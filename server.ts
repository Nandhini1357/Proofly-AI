import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';

import {
  clearDemoDataForUser,
  createDocumentRecord,
  createLocalUser,
  createMaintenanceRecord,
  createProductRecord,
  createRepairRecord,
  deleteDocumentRecord,
  deleteMaintenanceRecord,
  deleteProductRecord,
  deleteRepairRecord,
  deleteUserAccount,
  getUserByEmail,
  getUserDocumentById,
  getUserProductById,
  listProductDocuments,
  listUserActivities,
  listUserMaintenance,
  listUserProducts,
  listUserRepairs,
  seedDemoDataForUser,
  setPasswordResetToken,
  updateMaintenanceRecord,
  updateProductRecord,
  updateUserPassword,
  updateUserProfile,
} from './src/db/repository.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createSessionToken,
  generateResetCode,
  hashPassword,
  hashResetCode,
  verifyPassword,
} from './src/lib/session.ts';
import {
  estimateDepreciatedValue,
  evaluateWarrantyStatus,
  validateProductPayload,
} from './src/lib/warranty.ts';
import {
  ALLOWED_DOCUMENT_MIMES,
  ALLOWED_IMAGE_MIMES,
  MAX_UPLOAD_BYTES,
  readPrivateFile,
  savePrivateFile,
} from './src/services/storage.ts';
import {
  analyzeInvoiceFile,
  generateEwasteGuidance,
  generateMaintenanceSuggestions,
  generatePortfolioInsights,
  generateWarrantyClaimEmail,
  runRepairAssistant,
  runRepairVsReplaceAnalysis,
  runResaleEstimator,
} from './src/services/gemini.ts';

const app = express();
const PORT = 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Security headers suitable for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

function parseId(raw: string | string[] | undefined): number | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val || !/^\d+$/.test(val)) return null;
  const num = Number(val);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; message?: string };
  const msg = err?.message || 'AI analysis failed.';
  if (err?.status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  if (err?.status === 403 || err?.status === 401 || msg.includes('API_KEY')) {
    return {
      status: 503,
      message: 'Gemini AI API key is missing or invalid. Check Settings > Secrets.',
    };
  }
  return { status: 502, message: msg };
}

// ============================================================================
// AUTHENTICATION & ACCOUNT ROUTES
// ============================================================================

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (displayName.length < 2 || displayName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const uid = `local_${crypto.randomUUID()}`;
    const user = await createLocalUser({ uid, email, displayName, passwordHash });
    const token = createSessionToken(user.uid, user.email);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider,
        phone: user.phone,
        location: user.location,
        currency: user.currency,
      },
    });
  } catch (error: unknown) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Could not create account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await getUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({
        error: 'Invalid email or password. If you signed up with Google, use Sign in with Google.',
      });
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSessionToken(user.uid, user.email);
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider,
        phone: user.phone,
        location: user.location,
        currency: user.currency,
      },
    });
  } catch (error: unknown) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const user = await getUserByEmail(email);
    if (!user || user.authProvider !== 'email') {
      res.json({
        message:
          'If an email/password account exists for that address, a 6-digit recovery code has been issued.',
        codeIssued: false,
      });
      return;
    }

    const { code, hash, expiresAt } = generateResetCode();
    await setPasswordResetToken(user.id, hash, expiresAt);

    res.json({
      message:
        'A 15-minute password recovery code has been generated. Because no external SMTP mail server is connected in this preview environment, the verification code is shown below so you can complete the reset.',
      codeIssued: true,
      previewRecoveryCode: code,
    });
  } catch (error: unknown) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Could not start password recovery.' });
  }
});

app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!email || !/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Valid email and 6-digit recovery code are required.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const user = await getUserByEmail(email);
    if (
      !user ||
      !user.resetTokenHash ||
      !user.resetTokenExpiresAt ||
      new Date() > new Date(user.resetTokenExpiresAt)
    ) {
      res.status(400).json({ error: 'Recovery code is invalid or has expired.' });
      return;
    }

    const providedHash = hashResetCode(code);
    if (providedHash !== user.resetTokenHash) {
      res.status(400).json({ error: 'Incorrect recovery code.' });
      return;
    }

    const newHash = await hashPassword(newPassword);
    await updateUserPassword(user.id, newHash);
    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (error: unknown) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Could not reset password.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.authUser });
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.authUser!.id;
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : undefined;
    const phone =
      typeof req.body?.phone === 'string' ? req.body.phone.trim() || null : undefined;
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim() || null : undefined;
    const currency =
      typeof req.body?.currency === 'string' &&
      ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'].includes(req.body.currency)
        ? req.body.currency
        : undefined;

    if (displayName !== undefined && (displayName.length < 2 || displayName.length > 80)) {
      res.status(400).json({ error: 'Display name must be between 2 and 80 characters.' });
      return;
    }

    const updated = await updateUserProfile(userId, {
      ...(displayName !== undefined ? { displayName } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(location !== undefined ? { location } : {}),
      ...(currency !== undefined ? { currency } : {}),
    });

    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        displayName: updated.displayName,
        authProvider: updated.authProvider,
        phone: updated.phone,
        location: updated.location,
        currency: updated.currency,
      },
    });
  } catch (error: unknown) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

app.delete('/api/auth/account', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await deleteUserAccount(req.authUser!.id);
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Account deletion error:', error);
    res.status(500).json({ error: 'Failed to delete account and data.' });
  }
});

// ============================================================================
// DEMO PORTFOLIO ROUTES (CLEARLY LABELED)
// ============================================================================

app.post('/api/demo/seed', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await seedDemoDataForUser(req.authUser!.id);
    res.json(result);
  } catch (error: unknown) {
    console.error('Seed demo error:', error);
    res.status(500).json({ error: 'Failed to load demonstration portfolio.' });
  }
});

app.delete('/api/demo/clear', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await clearDemoDataForUser(req.authUser!.id);
    res.json(result);
  } catch (error: unknown) {
    console.error('Clear demo error:', error);
    res.status(500).json({ error: 'Failed to clear demonstration records.' });
  }
});

// ============================================================================
// DASHBOARD & ANALYTICS SUMMARY
// ============================================================================

app.get('/api/dashboard/summary', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.authUser!.id;
    const [allProducts, allRepairs, allMaintenance, recentActivities] = await Promise.all([
      listUserProducts(userId),
      listUserRepairs(userId),
      listUserMaintenance(userId),
      listUserActivities(userId, 15),
    ]);

    const today = new Date();
    const todayIso = today.toISOString().slice(0, 10);

    let activeWarranties = 0;
    let expiringSoonWarranties = 0;
    let expiredWarranties = 0;
    let unknownWarranties = 0;
    let totalPurchaseExpenses = 0;
    let estimatedTotalAssetValue = 0;

    const categorySpendMap = new Map<string, number>();
    const monthlySpendMap = new Map<string, number>();

    const reminders: {
      productId: number;
      productName: string;
      brand: string;
      expiryDate: string;
      daysRemaining: number;
      reminderTier: 30 | 15 | 7 | 1;
    }[] = [];

    const enrichedProducts = allProducts.map((p) => {
      const warranty = evaluateWarrantyStatus(
        p.warrantyExpiryDate,
        p.purchaseDate,
        p.warrantyDurationMonths,
        today,
      );
      if (warranty.status === 'active') activeWarranties++;
      else if (warranty.status === 'expiring_soon') expiringSoonWarranties++;
      else if (warranty.status === 'expired') expiredWarranties++;
      else unknownWarranties++;

      if (warranty.reminderTier && warranty.expiryDate && warranty.daysRemaining !== null) {
        reminders.push({
          productId: p.id,
          productName: p.name,
          brand: p.brand,
          expiryDate: warranty.expiryDate,
          daysRemaining: warranty.daysRemaining,
          reminderTier: warranty.reminderTier,
        });
      }

      const price = Number(p.purchasePrice) || 0;
      totalPurchaseExpenses += price;
      const depVal = estimateDepreciatedValue(price, p.purchaseDate, p.category, p.condition, today);
      estimatedTotalAssetValue += depVal;

      categorySpendMap.set(p.category, (categorySpendMap.get(p.category) || 0) + price);
      if (p.purchaseDate && /^\d{4}-\d{2}/.test(p.purchaseDate)) {
        const monthKey = p.purchaseDate.slice(0, 7);
        monthlySpendMap.set(monthKey, (monthlySpendMap.get(monthKey) || 0) + price);
      }

      return { ...p, warranty, estimatedCurrentValue: depVal };
    });

    const totalRepairExpenses = allRepairs.reduce((sum, r) => sum + (Number(r.cost) || 0), 0);
    const totalMaintenanceExpenses = allMaintenance
      .filter((m) => m.status === 'completed')
      .reduce((sum, m) => sum + (Number(m.cost) || 0), 0);

    // Estimate potential savings from warranty-covered repairs (if logged cost is 0, estimate 15% of product price capped at 400)
    const productById = new Map(enrichedProducts.map((p) => [p.id, p]));
    const warrantyCoveredRepairs = allRepairs.filter((r) => r.coveredByWarranty);
    const potentialWarrantySavings = warrantyCoveredRepairs.reduce((sum, r) => {
      const prod = productById.get(r.productId);
      const fallbackVal = prod ? Math.min(450, Math.round((prod.purchasePrice || 0) * 0.15)) : 150;
      return sum + (r.cost > 0 ? r.cost : fallbackVal);
    }, 0);

    const upcomingMaintenance = allMaintenance
      .filter((m) => m.status !== 'completed')
      .map((m) => ({
        ...m,
        isOverdue: m.scheduledDate < todayIso,
        productName: productById.get(m.productId)?.name ?? 'Unknown Product',
        productBrand: productById.get(m.productId)?.brand ?? '',
      }))
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

    const monthlyExpenses = Array.from(monthlySpendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, purchaseAmount]) => {
        const repairAmt = allRepairs
          .filter((r) => r.repairDate.startsWith(month))
          .reduce((s, r) => s + (Number(r.cost) || 0), 0);
        const maintAmt = allMaintenance
          .filter((m) => (m.completedDate || m.scheduledDate).startsWith(month) && m.status === 'completed')
          .reduce((s, m) => s + (Number(m.cost) || 0), 0);
        return {
          month,
          purchaseAmount: Math.round(purchaseAmount),
          serviceAmount: Math.round(repairAmt + maintAmt),
        };
      });

    const categorySpending = Array.from(categorySpendMap.entries()).map(([category, amount]) => ({
      category: category.charAt(0).toUpperCase() + category.slice(1),
      amount: Math.round(amount),
    }));

    const warrantyDistribution = [
      { name: 'Active', value: activeWarranties, color: '#16A34A' },
      { name: 'Expiring Soon', value: expiringSoonWarranties, color: '#D97706' },
      { name: 'Expired', value: expiredWarranties, color: '#DC2626' },
      { name: 'Unknown', value: unknownWarranties, color: '#64748B' },
    ];

    const depreciationBreakdown = enrichedProducts.map((p) => ({
      name: p.name.length > 22 ? `${p.name.slice(0, 20)}...` : p.name,
      purchasePrice: Math.round(p.purchasePrice),
      estimatedValue: p.estimatedCurrentValue,
    }));

    reminders.sort((a, b) => a.daysRemaining - b.daysRemaining);

    res.json({
      stats: {
        totalProducts: allProducts.length,
        activeWarranties: activeWarranties + expiringSoonWarranties,
        expiringSoonCount: expiringSoonWarranties,
        expiredWarranties,
        unknownWarranties,
        totalPurchaseExpenses: Math.round(totalPurchaseExpenses),
        totalRepairExpenses: Math.round(totalRepairExpenses),
        totalMaintenanceExpenses: Math.round(totalMaintenanceExpenses),
        estimatedTotalAssetValue: Math.round(estimatedTotalAssetValue),
        potentialWarrantySavings: Math.round(potentialWarrantySavings),
        upcomingMaintenanceCount: upcomingMaintenance.length,
        hasDemoData: allProducts.some((p) => p.isDemo),
      },
      reminders,
      upcomingMaintenance: upcomingMaintenance.slice(0, 8),
      recentActivities,
      charts: {
        monthlyExpenses,
        categorySpending,
        warrantyDistribution,
        depreciationBreakdown,
      },
    });
  } catch (error: unknown) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ error: 'Failed to load dashboard summary.' });
  }
});

// ============================================================================
// PRODUCTS & DIGITAL PRODUCT PASSPORT ROUTES
// ============================================================================

app.get('/api/products', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.authUser!.id;
    const [rows, allRepairs, allMaintenance] = await Promise.all([
      listUserProducts(userId),
      listUserRepairs(userId),
      listUserMaintenance(userId),
    ]);

    const repairTotals = new Map<number, { count: number; totalCost: number }>();
    for (const r of allRepairs) {
      const prev = repairTotals.get(r.productId) || { count: 0, totalCost: 0 };
      repairTotals.set(r.productId, {
        count: prev.count + 1,
        totalCost: prev.totalCost + (Number(r.cost) || 0),
      });
    }

    const upcomingMaintCounts = new Map<number, number>();
    for (const m of allMaintenance) {
      if (m.status !== 'completed') {
        upcomingMaintCounts.set(m.productId, (upcomingMaintCounts.get(m.productId) || 0) + 1);
      }
    }

    const enriched = rows.map((p) => {
      const warranty = evaluateWarrantyStatus(
        p.warrantyExpiryDate,
        p.purchaseDate,
        p.warrantyDurationMonths,
      );
      const rep = repairTotals.get(p.id) || { count: 0, totalCost: 0 };
      return {
        ...p,
        warranty,
        estimatedCurrentValue: estimateDepreciatedValue(
          p.purchasePrice,
          p.purchaseDate,
          p.category,
          p.condition,
        ),
        repairCount: rep.count,
        repairTotalCost: Math.round(rep.totalCost),
        upcomingMaintenanceCount: upcomingMaintCounts.get(p.id) || 0,
      };
    });

    res.json({ products: enriched });
  } catch (error: unknown) {
    console.error('List products error:', error);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

app.get('/api/products/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = parseId(req.params['id']);
    if (!productId) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const userId = req.authUser!.id;
    const product = await getUserProductById(userId, productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const [docs, productRepairs, productMaintenance] = await Promise.all([
      listProductDocuments(userId, productId),
      listUserRepairs(userId, productId),
      listUserMaintenance(userId, productId),
    ]);

    const warranty = evaluateWarrantyStatus(
      product.warrantyExpiryDate,
      product.purchaseDate,
      product.warrantyDurationMonths,
    );

    // Build chronological ownership timeline for the Digital Product Passport
    const timeline: { date: string; type: string; title: string; subtitle: string }[] = [];
    if (product.purchaseDate) {
      timeline.push({
        date: product.purchaseDate,
        type: 'purchase',
        title: `Purchased from ${product.sellerName || 'Retailer'}`,
        subtitle: `Invoice ${product.invoiceNumber || 'Not recorded'} · Price ${product.purchasePrice}`,
      });
    }
    for (const r of productRepairs) {
      timeline.push({
        date: r.repairDate,
        type: 'repair',
        title: `Repair: ${r.issueTitle}`,
        subtitle: r.coveredByWarranty
          ? `Warranty covered · ${r.serviceProvider || 'Authorized service'}`
          : `Cost ${r.cost} · ${r.serviceProvider || 'Service center'}`,
      });
    }
    for (const m of productMaintenance) {
      timeline.push({
        date: m.completedDate || m.scheduledDate,
        type: 'maintenance',
        title: `Maintenance (${m.status}): ${m.title}`,
        subtitle: m.cost > 0 ? `Service expense ${m.cost}` : 'Preventive service record',
      });
    }
    if (warranty.expiryDate) {
      timeline.push({
        date: warranty.expiryDate,
        type: 'warranty_expiry',
        title: warranty.status === 'expired' ? 'Warranty Expired' : 'Warranty Expiry Date',
        subtitle: warranty.remainingText,
      });
    }
    timeline.sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      product: {
        ...product,
        warranty,
        estimatedCurrentValue: estimateDepreciatedValue(
          product.purchasePrice,
          product.purchaseDate,
          product.category,
          product.condition,
        ),
      },
      documents: docs.map((d) => ({
        id: d.id,
        productId: d.productId,
        docType: d.docType,
        fileName: d.fileName,
        mimeType: d.mimeType,
        fileSize: d.fileSize,
        createdAt: d.createdAt,
      })),
      repairs: productRepairs,
      maintenance: productMaintenance,
      timeline,
    });
  } catch (error: unknown) {
    console.error('Get product passport error:', error);
    res.status(500).json({ error: 'Failed to load product details.' });
  }
});

app.post('/api/products', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const validation = validateProductPayload(req.body || {});
    if (!validation.valid) {
      res.status(400).json({ error: validation.errors.join(' ') });
      return;
    }

    const userId = req.authUser!.id;
    const created = await createProductRecord(userId, {
      name: req.body.name,
      brand: req.body.brand,
      modelNumber: req.body.modelNumber,
      serialNumber: req.body.serialNumber,
      category: req.body.category,
      purchaseDate: req.body.purchaseDate,
      purchasePrice: Number(req.body.purchasePrice) || 0,
      invoiceNumber: req.body.invoiceNumber,
      sellerName: req.body.sellerName,
      warrantyDurationMonths:
        req.body.warrantyDurationMonths !== undefined && req.body.warrantyDurationMonths !== ''
          ? Number(req.body.warrantyDurationMonths)
          : null,
      warrantyExpiryDate: req.body.warrantyExpiryDate,
      condition: req.body.condition || 'excellent',
      imageUrl: req.body.imageUrl,
      notes: req.body.notes,
      isDemo: false,
    });

    // Attach invoice document if it was saved during AI Invoice Scanner upload
    if (
      req.body.pendingDocument &&
      typeof req.body.pendingDocument.storageKey === 'string' &&
      typeof req.body.pendingDocument.fileName === 'string'
    ) {
      await createDocumentRecord(userId, {
        productId: created.id,
        docType: 'invoice',
        fileName: req.body.pendingDocument.fileName.slice(0, 180),
        mimeType: req.body.pendingDocument.mimeType || 'application/pdf',
        fileSize: Number(req.body.pendingDocument.fileSize) || 0,
        storageKey: path.basename(req.body.pendingDocument.storageKey),
      });
    }

    res.status(201).json({
      product: {
        ...created,
        warranty: evaluateWarrantyStatus(
          created.warrantyExpiryDate,
          created.purchaseDate,
          created.warrantyDurationMonths,
        ),
      },
    });
  } catch (error: unknown) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

app.put('/api/products/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = parseId(req.params['id']);
    if (!productId) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const validation = validateProductPayload(req.body || {});
    if (!validation.valid) {
      res.status(400).json({ error: validation.errors.join(' ') });
      return;
    }

    const updated = await updateProductRecord(req.authUser!.id, productId, {
      name: req.body.name,
      brand: req.body.brand,
      modelNumber: req.body.modelNumber,
      serialNumber: req.body.serialNumber,
      category: req.body.category,
      purchaseDate: req.body.purchaseDate,
      purchasePrice: Number(req.body.purchasePrice) || 0,
      invoiceNumber: req.body.invoiceNumber,
      sellerName: req.body.sellerName,
      warrantyDurationMonths:
        req.body.warrantyDurationMonths !== undefined && req.body.warrantyDurationMonths !== ''
          ? Number(req.body.warrantyDurationMonths)
          : null,
      warrantyExpiryDate: req.body.warrantyExpiryDate,
      condition: req.body.condition || 'excellent',
      imageUrl: req.body.imageUrl,
      notes: req.body.notes,
    });

    if (!updated) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    res.json({
      product: {
        ...updated,
        warranty: evaluateWarrantyStatus(
          updated.warrantyExpiryDate,
          updated.purchaseDate,
          updated.warrantyDurationMonths,
        ),
      },
    });
  } catch (error: unknown) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

app.delete('/api/products/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = parseId(req.params['id']);
    if (!productId) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const deleted = await deleteProductRecord(req.authUser!.id, productId);
    if (!deleted) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

// Upload product photo (private authenticated storage)
app.post(
  '/api/products/:id/image',
  requireAuth,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    try {
      const productId = parseId(req.params['id']);
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const userId = req.authUser!.id;
      const product = await getUserProductById(userId, productId);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }

      const saved = await savePrivateFile(
        req.file.buffer,
        req.file.mimetype,
        ALLOWED_IMAGE_MIMES,
      );
      const doc = await createDocumentRecord(userId, {
        productId,
        docType: 'product_photo',
        fileName: req.file.originalname.slice(0, 160),
        mimeType: req.file.mimetype,
        fileSize: saved.fileSize,
        storageKey: saved.storageKey,
      });

      const privateImageUrl = `/api/documents/${doc.id}/download`;
      const updated = await updateProductRecord(userId, productId, {
        name: product.name,
        brand: product.brand,
        modelNumber: product.modelNumber,
        serialNumber: product.serialNumber,
        category: product.category,
        purchaseDate: product.purchaseDate,
        purchasePrice: product.purchasePrice,
        invoiceNumber: product.invoiceNumber,
        sellerName: product.sellerName,
        warrantyDurationMonths: product.warrantyDurationMonths,
        warrantyExpiryDate: product.warrantyExpiryDate,
        condition: product.condition,
        imageUrl: privateImageUrl,
        notes: product.notes,
      });

      res.status(201).json({ imageUrl: privateImageUrl, product: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to upload product image.';
      res.status(400).json({ error: msg });
    }
  },
);

// Upload private invoice / warranty certificate / receipt
app.post(
  '/api/products/:id/documents',
  requireAuth,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    try {
      const productId = parseId(req.params['id']);
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const userId = req.authUser!.id;
      const product = await getUserProductById(userId, productId);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select a PDF, JPG, or PNG document to upload.' });
        return;
      }

      const rawType = typeof req.body?.docType === 'string' ? req.body.docType : 'invoice';
      const docType = ['invoice', 'warranty', 'receipt', 'other'].includes(rawType)
        ? rawType
        : 'invoice';

      const saved = await savePrivateFile(
        req.file.buffer,
        req.file.mimetype,
        ALLOWED_DOCUMENT_MIMES,
      );
      const doc = await createDocumentRecord(userId, {
        productId,
        docType,
        fileName: req.file.originalname.slice(0, 180),
        mimeType: req.file.mimetype,
        fileSize: saved.fileSize,
        storageKey: saved.storageKey,
      });

      res.status(201).json({
        document: {
          id: doc.id,
          productId: doc.productId,
          docType: doc.docType,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          fileSize: doc.fileSize,
          createdAt: doc.createdAt,
        },
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Document upload failed.';
      res.status(400).json({ error: msg });
    }
  },
);

app.get('/api/documents/:id/download', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const docId = parseId(req.params['id']);
    if (!docId) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }
    const doc = await getUserDocumentById(req.authUser!.id, docId);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const buffer = await readPrivateFile(doc.storageKey);
    const safeName = doc.fileName.replace(/[^\w.-]/g, '_');
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  } catch (error: unknown) {
    console.error('Download document error:', error);
    res.status(404).json({ error: 'Stored file could not be retrieved.' });
  }
});

app.delete('/api/documents/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const docId = parseId(req.params['id']);
    if (!docId) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }
    const removed = await deleteDocumentRecord(req.authUser!.id, docId);
    if (!removed) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document.' });
  }
});

// ============================================================================
// REPAIRS & MAINTENANCE ROUTES
// ============================================================================

app.get('/api/repairs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await listUserRepairs(req.authUser!.id);
    res.json({ repairs: rows });
  } catch (error: unknown) {
    console.error('List repairs error:', error);
    res.status(500).json({ error: 'Failed to load repair history.' });
  }
});

app.post('/api/repairs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    const issueTitle = typeof req.body?.issueTitle === 'string' ? req.body.issueTitle.trim() : '';
    const repairDate = typeof req.body?.repairDate === 'string' ? req.body.repairDate.trim() : '';
    const cost = Number(req.body?.cost ?? 0);

    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Valid product selection is required.' });
      return;
    }
    if (issueTitle.length < 3 || issueTitle.length > 160) {
      res.status(400).json({ error: 'Repair title must be 3 to 160 characters.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(repairDate)) {
      res.status(400).json({ error: 'Repair date must use YYYY-MM-DD format.' });
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      res.status(400).json({ error: 'Repair cost must be a valid non-negative number.' });
      return;
    }

    const owned = await getUserProductById(req.authUser!.id, productId);
    if (!owned) {
      res.status(404).json({ error: 'Selected product was not found.' });
      return;
    }

    const created = await createRepairRecord(req.authUser!.id, {
      productId,
      issueTitle,
      description: typeof req.body?.description === 'string' ? req.body.description : null,
      repairDate,
      cost,
      coveredByWarranty: Boolean(req.body?.coveredByWarranty),
      serviceProvider:
        typeof req.body?.serviceProvider === 'string' ? req.body.serviceProvider : null,
      status: ['open', 'in_progress', 'completed'].includes(req.body?.status)
        ? req.body.status
        : 'completed',
    });

    res.status(201).json({ repair: created });
  } catch (error: unknown) {
    console.error('Create repair error:', error);
    res.status(500).json({ error: 'Failed to log repair record.' });
  }
});

app.delete('/api/repairs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const repairId = parseId(req.params['id']);
    if (!repairId) {
      res.status(400).json({ error: 'Invalid repair ID.' });
      return;
    }
    const ok = await deleteRepairRecord(req.authUser!.id, repairId);
    if (!ok) {
      res.status(404).json({ error: 'Repair record not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Delete repair error:', error);
    res.status(500).json({ error: 'Failed to delete repair record.' });
  }
});

app.get('/api/maintenance', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.authUser!.id;
    const [schedules, userProducts] = await Promise.all([
      listUserMaintenance(userId),
      listUserProducts(userId),
    ]);
    const prodMap = new Map(userProducts.map((p) => [p.id, p]));
    const todayIso = new Date().toISOString().slice(0, 10);

    const enriched = schedules.map((s) => ({
      ...s,
      isOverdue: s.status !== 'completed' && s.scheduledDate < todayIso,
      productName: prodMap.get(s.productId)?.name ?? 'Unknown Product',
      productBrand: prodMap.get(s.productId)?.brand ?? '',
    }));

    res.json({ maintenance: enriched });
  } catch (error: unknown) {
    console.error('List maintenance error:', error);
    res.status(500).json({ error: 'Failed to load maintenance schedules.' });
  }
});

app.post('/api/maintenance', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const scheduledDate =
      typeof req.body?.scheduledDate === 'string' ? req.body.scheduledDate.trim() : '';
    const cost = Number(req.body?.cost ?? 0);

    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Valid product selection is required.' });
      return;
    }
    if (title.length < 3 || title.length > 160) {
      res.status(400).json({ error: 'Service title must be 3 to 160 characters.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      res.status(400).json({ error: 'Scheduled date must use YYYY-MM-DD format.' });
      return;
    }

    const owned = await getUserProductById(req.authUser!.id, productId);
    if (!owned) {
      res.status(404).json({ error: 'Selected product was not found.' });
      return;
    }

    const created = await createMaintenanceRecord(req.authUser!.id, {
      productId,
      title,
      description: typeof req.body?.description === 'string' ? req.body.description : null,
      scheduledDate,
      completedDate:
        req.body?.status === 'completed'
          ? req.body?.completedDate || new Date().toISOString().slice(0, 10)
          : null,
      cost: Number.isFinite(cost) && cost >= 0 ? cost : 0,
      status: req.body?.status === 'completed' ? 'completed' : 'scheduled',
      reminderDaysBefore: Number(req.body?.reminderDaysBefore) || 7,
      serviceProvider:
        typeof req.body?.serviceProvider === 'string' ? req.body.serviceProvider : null,
    });

    res.status(201).json({ maintenance: created });
  } catch (error: unknown) {
    console.error('Create maintenance error:', error);
    res.status(500).json({ error: 'Failed to schedule maintenance.' });
  }
});

app.patch('/api/maintenance/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const maintenanceId = parseId(req.params['id']);
    if (!maintenanceId) {
      res.status(400).json({ error: 'Invalid maintenance ID.' });
      return;
    }
    const patch: Record<string, unknown> = {};
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      patch['title'] = req.body.title.trim();
    }
    if (typeof req.body?.description === 'string') {
      patch['description'] = req.body.description.trim() || null;
    }
    if (
      typeof req.body?.scheduledDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.body.scheduledDate)
    ) {
      patch['scheduledDate'] = req.body.scheduledDate;
    }
    if (req.body?.status === 'completed' || req.body?.status === 'scheduled') {
      patch['status'] = req.body.status;
      patch['completedDate'] =
        req.body.status === 'completed'
          ? req.body.completedDate || new Date().toISOString().slice(0, 10)
          : null;
    }
    if (req.body?.cost !== undefined && Number.isFinite(Number(req.body.cost))) {
      patch['cost'] = Math.max(0, Number(req.body.cost));
    }
    if (typeof req.body?.serviceProvider === 'string') {
      patch['serviceProvider'] = req.body.serviceProvider.trim() || null;
    }

    const updated = await updateMaintenanceRecord(req.authUser!.id, maintenanceId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Maintenance record not found.' });
      return;
    }
    res.json({ maintenance: updated });
  } catch (error: unknown) {
    console.error('Update maintenance error:', error);
    res.status(500).json({ error: 'Failed to update maintenance record.' });
  }
});

app.delete('/api/maintenance/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const maintenanceId = parseId(req.params['id']);
    if (!maintenanceId) {
      res.status(400).json({ error: 'Invalid maintenance ID.' });
      return;
    }
    const ok = await deleteMaintenanceRecord(req.authUser!.id, maintenanceId);
    if (!ok) {
      res.status(404).json({ error: 'Maintenance record not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('Delete maintenance error:', error);
    res.status(500).json({ error: 'Failed to delete maintenance schedule.' });
  }
});

// ============================================================================
// SERVER-SIDE GEMINI AI ROUTES
// ============================================================================

app.post(
  '/api/ai/scan-invoice',
  requireAuth,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please upload a PDF, JPG, or PNG invoice file.' });
        return;
      }
      if (!ALLOWED_DOCUMENT_MIMES.has(req.file.mimetype)) {
        res.status(400).json({ error: 'Unsupported file type. Upload a PDF, JPG, or PNG invoice.' });
        return;
      }

      const [extracted, saved] = await Promise.all([
        analyzeInvoiceFile(req.file.buffer, req.file.mimetype, req.file.originalname),
        savePrivateFile(req.file.buffer, req.file.mimetype, ALLOWED_DOCUMENT_MIMES),
      ]);

      res.json({
        extracted,
        pendingDocument: {
          storageKey: saved.storageKey,
          fileName: req.file.originalname.slice(0, 180),
          mimeType: req.file.mimetype,
          fileSize: saved.fileSize,
        },
      });
    } catch (error: unknown) {
      console.error('AI scan-invoice error:', error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  },
);

app.post('/api/ai/repair-assistant', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    const issueDescription =
      typeof req.body?.issueDescription === 'string' ? req.body.issueDescription.trim() : '';

    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Please select a registered product.' });
      return;
    }
    if (issueDescription.length < 8) {
      res.status(400).json({ error: 'Please describe the issue in at least 8 characters.' });
      return;
    }

    const userId = req.authUser!.id;
    const product = await getUserProductById(userId, productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const repairHistory = await listUserRepairs(userId, productId);
    const warranty = evaluateWarrantyStatus(
      product.warrantyExpiryDate,
      product.purchaseDate,
      product.warrantyDurationMonths,
    );

    const analysis = await runRepairAssistant({
      product: {
        name: product.name,
        brand: product.brand,
        modelNumber: product.modelNumber,
        category: product.category,
        purchaseDate: product.purchaseDate,
        purchasePrice: product.purchasePrice,
        warrantyStatus: warranty.status,
        warrantyExpiryDate: warranty.expiryDate,
        condition: product.condition,
      },
      repairHistory: repairHistory.map((r) => ({
        issueTitle: r.issueTitle,
        repairDate: r.repairDate,
        cost: r.cost,
        coveredByWarranty: r.coveredByWarranty,
      })),
      issueDescription,
      currency: req.authUser!.currency,
    });

    res.json({ analysis, warranty });
  } catch (error: unknown) {
    console.error('AI repair-assistant error:', error);
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/repair-vs-replace', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Please select a registered product.' });
      return;
    }
    const userId = req.authUser!.id;
    const product = await getUserProductById(userId, productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const originalPurchasePrice = Number(req.body?.originalPurchasePrice ?? product.purchasePrice);
    const productAgeMonths = Number(req.body?.productAgeMonths ?? 12);
    const estimatedRepairCost = Number(req.body?.estimatedRepairCost ?? 0);
    const replacementCost = Number(req.body?.replacementCost ?? product.purchasePrice);
    const expectedRemainingLifespanMonths = Number(req.body?.expectedRemainingLifespanMonths ?? 24);

    if (
      !Number.isFinite(estimatedRepairCost) ||
      estimatedRepairCost < 0 ||
      !Number.isFinite(replacementCost) ||
      replacementCost <= 0 ||
      !Number.isFinite(expectedRemainingLifespanMonths) ||
      expectedRemainingLifespanMonths <= 0
    ) {
      res.status(400).json({ error: 'Please enter valid positive cost and lifespan assumptions.' });
      return;
    }

    const repairHistory = await listUserRepairs(userId, productId);
    const warranty = evaluateWarrantyStatus(
      product.warrantyExpiryDate,
      product.purchaseDate,
      product.warrantyDurationMonths,
    );

    const result = await runRepairVsReplaceAnalysis({
      productName: product.name,
      brand: product.brand,
      category: product.category,
      warrantyStatus: warranty.status,
      warrantyExpiryDate: warranty.expiryDate,
      originalPurchasePrice,
      productAgeMonths,
      estimatedRepairCost,
      replacementCost,
      expectedRemainingLifespanMonths,
      previousRepairCount: repairHistory.length,
      previousRepairTotalCost: repairHistory.reduce((s, r) => s + (Number(r.cost) || 0), 0),
      currency: req.authUser!.currency,
    });

    res.json({ result, warranty });
  } catch (error: unknown) {
    console.error('AI repair-vs-replace error:', error);
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/resale-estimator', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Please select a registered product.' });
      return;
    }
    const userId = req.authUser!.id;
    const product = await getUserProductById(userId, productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const condition =
      typeof req.body?.condition === 'string' &&
      ['excellent', 'good', 'fair', 'poor'].includes(req.body.condition)
        ? req.body.condition
        : product.condition;

    const repairHistory = await listUserRepairs(userId, productId);
    const warranty = evaluateWarrantyStatus(
      product.warrantyExpiryDate,
      product.purchaseDate,
      product.warrantyDurationMonths,
    );

    let ageMonths = 12;
    if (product.purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(product.purchaseDate)) {
      const [y, m, d] = product.purchaseDate.split('-').map(Number);
      const diffMs = Date.now() - Date.UTC(y, m - 1, d);
      ageMonths = Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24 * 30.44)));
    }

    const estimate = await runResaleEstimator({
      productName: product.name,
      brand: product.brand,
      modelNumber: product.modelNumber,
      category: product.category,
      purchasePrice: product.purchasePrice,
      purchaseDate: product.purchaseDate,
      ageMonths,
      condition,
      warrantyStatus: warranty.status,
      repairCount: repairHistory.length,
      repairTotalCost: repairHistory.reduce((s, r) => s + (Number(r.cost) || 0), 0),
      currency: req.authUser!.currency,
    });

    res.json({ estimate, ageMonths, warranty });
  } catch (error: unknown) {
    console.error('AI resale-estimator error:', error);
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/warranty-claim', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    const issueDescription =
      typeof req.body?.issueDescription === 'string' ? req.body.issueDescription.trim() : '';
    const requestedResolution =
      typeof req.body?.requestedResolution === 'string' && req.body.requestedResolution.trim()
        ? req.body.requestedResolution.trim()
        : 'Warranty repair or replacement';

    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Please select a registered product.' });
      return;
    }
    if (issueDescription.length < 8) {
      res.status(400).json({ error: 'Please describe the issue in at least 8 characters.' });
      return;
    }

    const user = req.authUser!;
    const product = await getUserProductById(user.id, productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const warranty = evaluateWarrantyStatus(
      product.warrantyExpiryDate,
      product.purchaseDate,
      product.warrantyDurationMonths,
    );

    const draft = await generateWarrantyClaimEmail({
      customerName: user.displayName,
      customerEmail: user.email,
      customerPhone: user.phone,
      product: {
        name: product.name,
        brand: product.brand,
        modelNumber: product.modelNumber,
        serialNumber: product.serialNumber,
        purchaseDate: product.purchaseDate,
        purchasePrice: product.purchasePrice,
        invoiceNumber: product.invoiceNumber,
        sellerName: product.sellerName,
        warrantyExpiryDate: warranty.expiryDate,
        warrantyStatus: warranty.status,
      },
      issueDescription,
      requestedResolution,
    });

    res.json({ draft, warranty });
  } catch (error: unknown) {
    console.error('AI warranty-claim error:', error);
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/maintenance-suggestions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Please select a product.' });
      return;
    }
    const userId = req.authUser!.id;
    const product = await getUserProductById(userId, productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existingMaint = await listUserMaintenance(userId, productId);
    const result = await generateMaintenanceSuggestions({
      productName: product.name,
      brand: product.brand,
      category: product.category,
      purchaseDate: product.purchaseDate,
      condition: product.condition,
      existingMaintenanceTitles: existingMaint.map((m) => m.title),
    });

    res.json(result);
  } catch (error: unknown) {
    console.error('AI maintenance-suggestions error:', error);
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/ewaste-guidance', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Please select a product.' });
      return;
    }
    const user = req.authUser!;
    const product = await getUserProductById(user.id, productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const userLocation =
      typeof req.body?.location === 'string' && req.body.location.trim()
        ? req.body.location.trim()
        : user.location;

    const guidance = await generateEwasteGuidance({
      productName: product.name,
      brand: product.brand,
      category: product.category,
      condition: product.condition,
      userLocation,
    });

    res.json({ guidance });
  } catch (error: unknown) {
    console.error('AI ewaste-guidance error:', error);
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/smart-insights', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const [allProducts, allRepairs, allMaintenance] = await Promise.all([
      listUserProducts(user.id),
      listUserRepairs(user.id),
      listUserMaintenance(user.id),
    ]);

    if (allProducts.length === 0) {
      res.json({
        portfolioSummary:
          'Add your first product or load the demonstration portfolio to unlock personalized AI insights.',
        insights: [],
      });
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const prodMap = new Map(allProducts.map((p) => [p.id, p]));

    const payload = {
      todayIso,
      currency: user.currency,
      products: allProducts.map((p) => {
        const w = evaluateWarrantyStatus(
          p.warrantyExpiryDate,
          p.purchaseDate,
          p.warrantyDurationMonths,
        );
        const prodRepairs = allRepairs.filter((r) => r.productId === p.id);
        const prodMaint = allMaintenance.filter(
          (m) => m.productId === p.id && m.status !== 'completed',
        );
        return {
          id: p.id,
          name: p.name,
          brand: p.brand,
          category: p.category,
          purchaseDate: p.purchaseDate,
          purchasePrice: p.purchasePrice,
          warrantyStatus: w.status,
          warrantyExpiryDate: w.expiryDate,
          daysRemaining: w.daysRemaining,
          condition: p.condition,
          repairCount: prodRepairs.length,
          repairSpend: prodRepairs.reduce((s, r) => s + (Number(r.cost) || 0), 0),
          upcomingMaintenanceCount: prodMaint.length,
        };
      }),
      upcomingMaintenance: allMaintenance
        .filter((m) => m.status !== 'completed')
        .map((m) => ({
          productId: m.productId,
          productName: prodMap.get(m.productId)?.name ?? 'Unknown Product',
          title: m.title,
          scheduledDate: m.scheduledDate,
          status: m.scheduledDate < todayIso ? 'overdue' : 'scheduled',
        })),
    };

    const result = await generatePortfolioInsights(payload);
    res.json(result);
  } catch (error: unknown) {
    console.error('AI smart-insights error:', error);
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
});

// Multer error handler
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'File exceeds the 10 MB upload limit.' });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }
  next(err);
});

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING
// ============================================================================

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Proofly server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Proofly server:', err);
  process.exit(1);
});
