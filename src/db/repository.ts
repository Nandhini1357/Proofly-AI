import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activities,
  documents,
  maintenanceSchedules,
  products,
  repairs,
  users,
} from './schema.ts';
import { calculateWarrantyExpiry } from '../lib/warranty.ts';
import { deletePrivateFile } from '../services/storage.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`[DB] ${context}:`, error);
  throw new Error('A database operation failed. Please try again.', { cause: error });
}

export async function getOrCreateGoogleUser(uid: string, email: string, displayName: string) {
  try {
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (existingByEmail.length > 0 && existingByEmail[0].uid !== uid) {
      const updated = await db
        .update(users)
        .set({ uid, updatedAt: new Date() })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      return updated[0];
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: email.toLowerCase(),
        displayName,
        authProvider: 'google',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email.toLowerCase(),
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    wrapDbError('getOrCreateGoogleUser', error);
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getUserByUid', error);
  }
}

export async function getUserByEmail(email: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getUserByEmail', error);
  }
}

export async function createLocalUser(data: {
  uid: string;
  email: string;
  displayName: string;
  passwordHash: string;
}) {
  try {
    const rows = await db
      .insert(users)
      .values({
        uid: data.uid,
        email: data.email.toLowerCase().trim(),
        displayName: data.displayName.trim(),
        passwordHash: data.passwordHash,
        authProvider: 'email',
      })
      .returning();
    return rows[0];
  } catch (error) {
    wrapDbError('createLocalUser', error);
  }
}

export async function setPasswordResetToken(
  userId: number,
  resetTokenHash: string,
  resetTokenExpiresAt: Date,
) {
  try {
    await db
      .update(users)
      .set({ resetTokenHash, resetTokenExpiresAt, updatedAt: new Date() })
      .where(eq(users.id, userId));
  } catch (error) {
    wrapDbError('setPasswordResetToken', error);
  }
}

export async function updateUserPassword(userId: number, passwordHash: string) {
  try {
    await db
      .update(users)
      .set({
        passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  } catch (error) {
    wrapDbError('updateUserPassword', error);
  }
}

export async function updateUserProfile(
  userId: number,
  patch: {
    displayName?: string;
    phone?: string | null;
    location?: string | null;
    currency?: string;
  },
) {
  try {
    const rows = await db
      .update(users)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return rows[0];
  } catch (error) {
    wrapDbError('updateUserProfile', error);
  }
}

export async function deleteUserAccount(userId: number) {
  try {
    const userDocs = await db
      .select({ storageKey: documents.storageKey })
      .from(documents)
      .where(eq(documents.userId, userId));

    for (const doc of userDocs) {
      await deletePrivateFile(doc.storageKey);
    }

    await db.delete(users).where(eq(users.id, userId));
  } catch (error) {
    wrapDbError('deleteUserAccount', error);
  }
}

export async function logActivity(
  userId: number,
  actionType: string,
  title: string,
  details?: string | null,
  productId?: number | null,
) {
  try {
    await db.insert(activities).values({
      userId,
      productId: productId ?? null,
      actionType,
      title,
      details: details ?? null,
    });
  } catch (error) {
    console.error('[DB] logActivity non-fatal error:', error);
  }
}

export async function listUserActivities(userId: number, limitCount = 20) {
  try {
    return await db
      .select()
      .from(activities)
      .where(eq(activities.userId, userId))
      .orderBy(desc(activities.createdAt))
      .limit(limitCount);
  } catch (error) {
    wrapDbError('listUserActivities', error);
  }
}

export async function listUserProducts(userId: number) {
  try {
    return await db
      .select()
      .from(products)
      .where(eq(products.userId, userId))
      .orderBy(desc(products.createdAt));
  } catch (error) {
    wrapDbError('listUserProducts', error);
  }
}

export async function getUserProductById(userId: number, productId: number) {
  try {
    const rows = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.userId, userId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getUserProductById', error);
  }
}

export async function createProductRecord(
  userId: number,
  data: {
    name: string;
    brand: string;
    modelNumber?: string | null;
    serialNumber?: string | null;
    category: string;
    purchaseDate?: string | null;
    purchasePrice: number;
    invoiceNumber?: string | null;
    sellerName?: string | null;
    warrantyDurationMonths?: number | null;
    warrantyExpiryDate?: string | null;
    condition?: string;
    imageUrl?: string | null;
    notes?: string | null;
    isDemo?: boolean;
  },
) {
  try {
    const computedExpiry =
      data.warrantyExpiryDate && data.warrantyExpiryDate.trim() !== ''
        ? data.warrantyExpiryDate.trim()
        : calculateWarrantyExpiry(data.purchaseDate, data.warrantyDurationMonths);

    const rows = await db
      .insert(products)
      .values({
        userId,
        name: data.name.trim(),
        brand: data.brand.trim(),
        modelNumber: data.modelNumber?.trim() || null,
        serialNumber: data.serialNumber?.trim() || null,
        category: data.category,
        purchaseDate: data.purchaseDate?.trim() || null,
        purchasePrice: Number(data.purchasePrice) || 0,
        invoiceNumber: data.invoiceNumber?.trim() || null,
        sellerName: data.sellerName?.trim() || null,
        warrantyDurationMonths:
          data.warrantyDurationMonths !== undefined && data.warrantyDurationMonths !== null
            ? Number(data.warrantyDurationMonths)
            : null,
        warrantyExpiryDate: computedExpiry,
        condition: data.condition || 'excellent',
        imageUrl: data.imageUrl?.trim() || null,
        notes: data.notes?.trim() || null,
        isDemo: Boolean(data.isDemo),
      })
      .returning();

    const created = rows[0];
    await logActivity(
      userId,
      'product_added',
      `Registered ${created.brand} ${created.name}`,
      created.warrantyExpiryDate
        ? `Warranty tracked through ${created.warrantyExpiryDate}`
        : 'Warranty date pending',
      created.id,
    );
    return created;
  } catch (error) {
    wrapDbError('createProductRecord', error);
  }
}

export async function updateProductRecord(
  userId: number,
  productId: number,
  data: {
    name: string;
    brand: string;
    modelNumber?: string | null;
    serialNumber?: string | null;
    category: string;
    purchaseDate?: string | null;
    purchasePrice: number;
    invoiceNumber?: string | null;
    sellerName?: string | null;
    warrantyDurationMonths?: number | null;
    warrantyExpiryDate?: string | null;
    condition?: string;
    imageUrl?: string | null;
    notes?: string | null;
  },
) {
  try {
    const computedExpiry =
      data.warrantyExpiryDate && data.warrantyExpiryDate.trim() !== ''
        ? data.warrantyExpiryDate.trim()
        : calculateWarrantyExpiry(data.purchaseDate, data.warrantyDurationMonths);

    const rows = await db
      .update(products)
      .set({
        name: data.name.trim(),
        brand: data.brand.trim(),
        modelNumber: data.modelNumber?.trim() || null,
        serialNumber: data.serialNumber?.trim() || null,
        category: data.category,
        purchaseDate: data.purchaseDate?.trim() || null,
        purchasePrice: Number(data.purchasePrice) || 0,
        invoiceNumber: data.invoiceNumber?.trim() || null,
        sellerName: data.sellerName?.trim() || null,
        warrantyDurationMonths:
          data.warrantyDurationMonths !== undefined && data.warrantyDurationMonths !== null
            ? Number(data.warrantyDurationMonths)
            : null,
        warrantyExpiryDate: computedExpiry,
        condition: data.condition || 'excellent',
        imageUrl: data.imageUrl !== undefined ? data.imageUrl?.trim() || null : undefined,
        notes: data.notes?.trim() || null,
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, productId), eq(products.userId, userId)))
      .returning();

    if (rows[0]) {
      await logActivity(
        userId,
        'product_updated',
        `Updated ${rows[0].brand} ${rows[0].name}`,
        null,
        rows[0].id,
      );
    }
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('updateProductRecord', error);
  }
}

export async function deleteProductRecord(userId: number, productId: number) {
  try {
    const existing = await getUserProductById(userId, productId);
    if (!existing) return false;

    const productDocs = await db
      .select({ storageKey: documents.storageKey })
      .from(documents)
      .where(and(eq(documents.productId, productId), eq(documents.userId, userId)));

    for (const doc of productDocs) {
      await deletePrivateFile(doc.storageKey);
    }

    await db
      .delete(products)
      .where(and(eq(products.id, productId), eq(products.userId, userId)));

    await logActivity(
      userId,
      'product_deleted',
      `Removed ${existing.brand} ${existing.name}`,
      'Product and associated private documents deleted',
      null,
    );
    return true;
  } catch (error) {
    wrapDbError('deleteProductRecord', error);
  }
}

// Documents
export async function listProductDocuments(userId: number, productId: number) {
  try {
    return await db
      .select()
      .from(documents)
      .where(and(eq(documents.userId, userId), eq(documents.productId, productId)))
      .orderBy(desc(documents.createdAt));
  } catch (error) {
    wrapDbError('listProductDocuments', error);
  }
}

export async function getUserDocumentById(userId: number, docId: number) {
  try {
    const rows = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, docId), eq(documents.userId, userId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('getUserDocumentById', error);
  }
}

export async function createDocumentRecord(
  userId: number,
  data: {
    productId: number;
    docType: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
    storageKey: string;
  },
) {
  try {
    const rows = await db
      .insert(documents)
      .values({
        userId,
        ...data,
      })
      .returning();

    await logActivity(
      userId,
      'document_uploaded',
      `Uploaded ${data.docType}: ${data.fileName}`,
      null,
      data.productId,
    );
    return rows[0];
  } catch (error) {
    wrapDbError('createDocumentRecord', error);
  }
}

export async function deleteDocumentRecord(userId: number, docId: number) {
  try {
    const existing = await getUserDocumentById(userId, docId);
    if (!existing) return false;
    await deletePrivateFile(existing.storageKey);
    await db.delete(documents).where(and(eq(documents.id, docId), eq(documents.userId, userId)));
    return true;
  } catch (error) {
    wrapDbError('deleteDocumentRecord', error);
  }
}

// Repairs
export async function listUserRepairs(userId: number, productId?: number) {
  try {
    const condition = productId
      ? and(eq(repairs.userId, userId), eq(repairs.productId, productId))
      : eq(repairs.userId, userId);

    return await db.select().from(repairs).where(condition).orderBy(desc(repairs.repairDate));
  } catch (error) {
    wrapDbError('listUserRepairs', error);
  }
}

export async function createRepairRecord(
  userId: number,
  data: {
    productId: number;
    issueTitle: string;
    description?: string | null;
    repairDate: string;
    cost: number;
    coveredByWarranty: boolean;
    serviceProvider?: string | null;
    status?: string;
  },
) {
  try {
    const rows = await db
      .insert(repairs)
      .values({
        userId,
        productId: data.productId,
        issueTitle: data.issueTitle.trim(),
        description: data.description?.trim() || null,
        repairDate: data.repairDate,
        cost: Number(data.cost) || 0,
        coveredByWarranty: Boolean(data.coveredByWarranty),
        serviceProvider: data.serviceProvider?.trim() || null,
        status: data.status || 'completed',
      })
      .returning();

    await logActivity(
      userId,
      'repair_logged',
      `Logged repair: ${data.issueTitle}`,
      data.coveredByWarranty ? 'Covered under warranty' : `Repair cost: $${Number(data.cost) || 0}`,
      data.productId,
    );
    return rows[0];
  } catch (error) {
    wrapDbError('createRepairRecord', error);
  }
}

export async function deleteRepairRecord(userId: number, repairId: number) {
  try {
    const rows = await db
      .delete(repairs)
      .where(and(eq(repairs.id, repairId), eq(repairs.userId, userId)))
      .returning();
    return rows.length > 0;
  } catch (error) {
    wrapDbError('deleteRepairRecord', error);
  }
}

// Maintenance Schedules
export async function listUserMaintenance(userId: number, productId?: number) {
  try {
    const condition = productId
      ? and(
          eq(maintenanceSchedules.userId, userId),
          eq(maintenanceSchedules.productId, productId),
        )
      : eq(maintenanceSchedules.userId, userId);

    return await db
      .select()
      .from(maintenanceSchedules)
      .where(condition)
      .orderBy(desc(maintenanceSchedules.scheduledDate));
  } catch (error) {
    wrapDbError('listUserMaintenance', error);
  }
}

export async function createMaintenanceRecord(
  userId: number,
  data: {
    productId: number;
    title: string;
    description?: string | null;
    scheduledDate: string;
    completedDate?: string | null;
    cost?: number;
    status?: string;
    reminderDaysBefore?: number;
    serviceProvider?: string | null;
  },
) {
  try {
    const rows = await db
      .insert(maintenanceSchedules)
      .values({
        userId,
        productId: data.productId,
        title: data.title.trim(),
        description: data.description?.trim() || null,
        scheduledDate: data.scheduledDate,
        completedDate: data.completedDate || null,
        cost: Number(data.cost) || 0,
        status: data.status || 'scheduled',
        reminderDaysBefore: Number(data.reminderDaysBefore) || 7,
        serviceProvider: data.serviceProvider?.trim() || null,
      })
      .returning();

    await logActivity(
      userId,
      'maintenance_scheduled',
      `Scheduled service: ${data.title}`,
      `Due ${data.scheduledDate}`,
      data.productId,
    );
    return rows[0];
  } catch (error) {
    wrapDbError('createMaintenanceRecord', error);
  }
}

export async function updateMaintenanceRecord(
  userId: number,
  maintenanceId: number,
  patch: {
    title?: string;
    description?: string | null;
    scheduledDate?: string;
    completedDate?: string | null;
    cost?: number;
    status?: string;
    reminderDaysBefore?: number;
    serviceProvider?: string | null;
  },
) {
  try {
    const rows = await db
      .update(maintenanceSchedules)
      .set(patch)
      .where(
        and(eq(maintenanceSchedules.id, maintenanceId), eq(maintenanceSchedules.userId, userId)),
      )
      .returning();

    if (rows[0] && patch.status === 'completed') {
      await logActivity(
        userId,
        'maintenance_completed',
        `Completed service: ${rows[0].title}`,
        `Cost recorded: $${rows[0].cost}`,
        rows[0].productId,
      );
    }
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('updateMaintenanceRecord', error);
  }
}

export async function deleteMaintenanceRecord(userId: number, maintenanceId: number) {
  try {
    const rows = await db
      .delete(maintenanceSchedules)
      .where(
        and(eq(maintenanceSchedules.id, maintenanceId), eq(maintenanceSchedules.userId, userId)),
      )
      .returning();
    return rows.length > 0;
  } catch (error) {
    wrapDbError('deleteMaintenanceRecord', error);
  }
}

/**
 * Seeds clearly labeled demonstration products, repairs, and maintenance schedules
 * relative to today's date so every warranty status (active, expiring soon, expired, unknown)
 * and reminder window (30/15/7/1 days) is immediately testable.
 */
export async function seedDemoDataForUser(userId: number) {
  const existing = await listUserProducts(userId);
  if (existing.some((p) => p.isDemo)) {
    return { seeded: false, message: 'Demonstration portfolio is already loaded.' };
  }

  const today = new Date();
  const isoOffset = (daysDelta: number) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    d.setUTCDate(d.getUTCDate() + daysDelta);
    return d.toISOString().slice(0, 10);
  };

  const laptop = await createProductRecord(userId, {
    name: 'ProBook Studio 16 Ultrabook',
    brand: 'AetherTech',
    modelNumber: 'AT-PB16-M4',
    serialNumber: 'SN-8842-AT901',
    category: 'electronics',
    purchaseDate: isoOffset(-350),
    purchasePrice: 2199,
    invoiceNumber: 'INV-2025-88412',
    sellerName: 'Direct Hardware Store',
    warrantyDurationMonths: 12,
    warrantyExpiryDate: isoOffset(14), // Expiring soon (15-day reminder tier)
    condition: 'excellent',
    imageUrl: '/src/assets/images/product_laptop_pro_1797055250977.jpg',
    notes: 'Demo item — primary workstation with 1-year hardware coverage expiring soon.',
    isDemo: true,
  });

  const fridge = await createProductRecord(userId, {
    name: 'Counter-Depth French Door Refrigerator',
    brand: 'NordicHome',
    modelNumber: 'NH-FR720SS',
    serialNumber: 'NH-44219-FR',
    category: 'appliances',
    purchaseDate: isoOffset(-420),
    purchasePrice: 2850,
    invoiceNumber: 'INV-NH-3091',
    sellerName: 'Metro Appliance Gallery',
    warrantyDurationMonths: 36,
    warrantyExpiryDate: isoOffset(675), // Active warranty
    condition: 'excellent',
    imageUrl: '/src/assets/images/product_refrigerator_smart_1797055249720.jpg',
    notes: 'Demo item — 3-year parts & compressor warranty.',
    isDemo: true,
  });

  const headphones = await createProductRecord(userId, {
    name: 'Monolith ANC Studio Headphones',
    brand: 'Monolith Audio',
    modelNumber: 'MA-ANC900',
    serialNumber: 'MA-77102-NV',
    category: 'accessories',
    purchaseDate: isoOffset(-540),
    purchasePrice: 399,
    invoiceNumber: 'INV-MA-11920',
    sellerName: 'SoundCraft Retailers',
    warrantyDurationMonths: 12,
    warrantyExpiryDate: isoOffset(-175), // Expired warranty
    condition: 'good',
    imageUrl: '/src/assets/images/product_headphones_anc_1797055251883.jpg',
    notes: 'Demo item — expired manufacturer warranty; ear cushions replaced once.',
    isDemo: true,
  });

  const scooter = await createProductRecord(userId, {
    name: 'Velo City Electric Commuter Scooter',
    brand: 'Velo Mobility',
    modelNumber: 'VM-C400-NV',
    serialNumber: 'VM-2025-5581',
    category: 'vehicles',
    purchaseDate: isoOffset(-220),
    purchasePrice: 949,
    invoiceNumber: 'INV-VM-6402',
    sellerName: 'Urban Mobility Hub',
    warrantyDurationMonths: 12,
    warrantyExpiryDate: isoOffset(6), // Expiring very soon (7-day reminder tier)
    condition: 'good',
    imageUrl: '/src/assets/images/product_ev_scooter_1797055251969.jpg',
    notes: 'Demo item — commuter scooter with hydraulic rear disc brake.',
    isDemo: true,
  });

  const camera = await createProductRecord(userId, {
    name: 'Alpha 7 Full-Frame Mirrorless Camera',
    brand: 'Sony',
    modelNumber: 'ILCE-7M4',
    serialNumber: 'SY-992104-A7',
    category: 'others',
    purchaseDate: isoOffset(-180),
    purchasePrice: 2498,
    invoiceNumber: 'INV-CAM-4410',
    sellerName: 'Precision Optics Co.',
    warrantyDurationMonths: null,
    warrantyExpiryDate: null, // Unknown warranty (triggers missing warranty insight)
    condition: 'excellent',
    imageUrl: '/src/assets/images/product_camera_mirrorless_1797055250099.jpg',
    notes: 'Demo item — warranty duration not yet entered so you can test missing warranty alerts.',
    isDemo: true,
  });

  await createRepairRecord(userId, {
    productId: laptop.id,
    issueTitle: 'USB-C charging port module replacement',
    description: 'Intermittent power delivery on left Thunderbolt port resolved by authorized center.',
    repairDate: isoOffset(-95),
    cost: 0,
    coveredByWarranty: true,
    serviceProvider: 'AetherTech Authorized Service',
    status: 'completed',
  });

  await createRepairRecord(userId, {
    productId: headphones.id,
    issueTitle: 'Right earpad cushion & headband foam replacement',
    description: 'Replaced worn acoustic pads after 16 months of daily use.',
    repairDate: isoOffset(-60),
    cost: 48,
    coveredByWarranty: false,
    serviceProvider: 'SoundCraft Repair Desk',
    status: 'completed',
  });

  await createRepairRecord(userId, {
    productId: scooter.id,
    issueTitle: 'Rear brake caliper alignment & tire sealant',
    description: 'Adjusted rotor clearance and topped up tubeless tire sealant.',
    repairDate: isoOffset(-40),
    cost: 75,
    coveredByWarranty: false,
    serviceProvider: 'Urban Mobility Workshop',
    status: 'completed',
  });

  await createMaintenanceRecord(userId, {
    productId: fridge.id,
    title: 'Replace water filter & vacuum condenser coils',
    description: 'Semi-annual filter replacement and rear coil dust cleaning for compressor efficiency.',
    scheduledDate: isoOffset(9),
    cost: 55,
    status: 'scheduled',
    reminderDaysBefore: 7,
    serviceProvider: 'Self / NordicHome Parts',
  });

  await createMaintenanceRecord(userId, {
    productId: scooter.id,
    title: 'Battery cell balance check & brake pad inspection',
    description: 'Pre-winter battery health diagnostic and tire pressure calibration.',
    scheduledDate: isoOffset(18),
    cost: 45,
    status: 'scheduled',
    reminderDaysBefore: 7,
    serviceProvider: 'Urban Mobility Workshop',
  });

  await createMaintenanceRecord(userId, {
    productId: camera.id,
    title: 'CMOS sensor wet cleaning & firmware update',
    description: 'Routine optical sensor dust removal prior to travel season.',
    scheduledDate: isoOffset(-15),
    completedDate: isoOffset(-14),
    cost: 65,
    status: 'completed',
    reminderDaysBefore: 7,
    serviceProvider: 'Precision Optics Lab',
  });

  return { seeded: true, count: 5 };
}

export async function clearDemoDataForUser(userId: number) {
  try {
    const demoProducts = await db
      .select()
      .from(products)
      .where(and(eq(products.userId, userId), eq(products.isDemo, true)));

    for (const prod of demoProducts) {
      await deleteProductRecord(userId, prod.id);
    }
    return { removed: demoProducts.length };
  } catch (error) {
    wrapDbError('clearDemoDataForUser', error);
  }
}
