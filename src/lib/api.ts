import { authFetch } from './firebase.ts';
import type {
  DashboardSummary,
  MaintenanceRecord,
  ProductDocument,
  ProductPassportPayload,
  ProductRecord,
  RepairRecord,
  UserProfile,
} from '../types/proofly.ts';

async function parseApiResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth (public)
  async register(body: { displayName: string; email: string; password: string }) {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return parseApiResponse<{ token: string; user: UserProfile }>(res);
  },

  async login(body: { email: string; password: string }) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return parseApiResponse<{ token: string; user: UserProfile }>(res);
  },

  async forgotPassword(email: string) {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    return parseApiResponse<{
      message: string;
      codeIssued: boolean;
      previewRecoveryCode?: string;
    }>(res);
  },

  async resetPassword(body: { email: string; code: string; newPassword: string }) {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return parseApiResponse<{ message: string }>(res);
  },

  // Authenticated profile
  async getMe() {
    const res = await authFetch('/api/auth/me');
    return parseApiResponse<{ user: UserProfile }>(res);
  },

  async updateProfile(patch: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'location' | 'currency'>>) {
    const res = await authFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    return parseApiResponse<{ user: UserProfile }>(res);
  },

  async deleteAccount() {
    const res = await authFetch('/api/auth/account', { method: 'DELETE' });
    return parseApiResponse<{ deleted: boolean }>(res);
  },

  // Demo data
  async seedDemo() {
    const res = await authFetch('/api/demo/seed', { method: 'POST' });
    return parseApiResponse<{ seeded: boolean; count?: number; message?: string }>(res);
  },

  async clearDemo() {
    const res = await authFetch('/api/demo/clear', { method: 'DELETE' });
    return parseApiResponse<{ removed: number }>(res);
  },

  // Dashboard
  async getDashboardSummary() {
    const res = await authFetch('/api/dashboard/summary');
    return parseApiResponse<DashboardSummary>(res);
  },

  // Products
  async listProducts() {
    const res = await authFetch('/api/products');
    return parseApiResponse<{ products: ProductRecord[] }>(res);
  },

  async getProductPassport(id: number) {
    const res = await authFetch(`/api/products/${id}`);
    return parseApiResponse<ProductPassportPayload>(res);
  },

  async createProduct(payload: Record<string, unknown>) {
    const res = await authFetch('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse<{ product: ProductRecord }>(res);
  },

  async updateProduct(id: number, payload: Record<string, unknown>) {
    const res = await authFetch(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return parseApiResponse<{ product: ProductRecord }>(res);
  },

  async deleteProduct(id: number) {
    const res = await authFetch(`/api/products/${id}`, { method: 'DELETE' });
    return parseApiResponse<{ deleted: boolean }>(res);
  },

  async uploadProductImage(productId: number, file: File) {
    const form = new FormData();
    form.append('file', file);
    const res = await authFetch(`/api/products/${productId}/image`, {
      method: 'POST',
      body: form,
    });
    return parseApiResponse<{ imageUrl: string; product: ProductRecord }>(res);
  },

  async uploadProductDocument(productId: number, file: File, docType: string) {
    const form = new FormData();
    form.append('file', file);
    form.append('docType', docType);
    const res = await authFetch(`/api/products/${productId}/documents`, {
      method: 'POST',
      body: form,
    });
    return parseApiResponse<{ document: ProductDocument }>(res);
  },

  async deleteDocument(docId: number) {
    const res = await authFetch(`/api/documents/${docId}`, { method: 'DELETE' });
    return parseApiResponse<{ deleted: boolean }>(res);
  },

  async downloadDocumentBlob(docId: number): Promise<Blob> {
    const res = await authFetch(`/api/documents/${docId}/download`);
    if (!res.ok) throw new Error('Could not download private document.');
    return res.blob();
  },

  // Repairs
  async listRepairs() {
    const res = await authFetch('/api/repairs');
    return parseApiResponse<{ repairs: RepairRecord[] }>(res);
  },

  async createRepair(payload: Record<string, unknown>) {
    const res = await authFetch('/api/repairs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse<{ repair: RepairRecord }>(res);
  },

  async deleteRepair(id: number) {
    const res = await authFetch(`/api/repairs/${id}`, { method: 'DELETE' });
    return parseApiResponse<{ deleted: boolean }>(res);
  },

  // Maintenance
  async listMaintenance() {
    const res = await authFetch('/api/maintenance');
    return parseApiResponse<{ maintenance: MaintenanceRecord[] }>(res);
  },

  async createMaintenance(payload: Record<string, unknown>) {
    const res = await authFetch('/api/maintenance', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse<{ maintenance: MaintenanceRecord }>(res);
  },

  async updateMaintenance(id: number, patch: Record<string, unknown>) {
    const res = await authFetch(`/api/maintenance/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    return parseApiResponse<{ maintenance: MaintenanceRecord }>(res);
  },

  async deleteMaintenance(id: number) {
    const res = await authFetch(`/api/maintenance/${id}`, { method: 'DELETE' });
    return parseApiResponse<{ deleted: boolean }>(res);
  },

  // AI Endpoints
  async scanInvoice(file: File) {
    const form = new FormData();
    form.append('file', file);
    const res = await authFetch('/api/ai/scan-invoice', {
      method: 'POST',
      body: form,
    });
    return parseApiResponse<{
      extracted: {
        productName: string | null;
        brand: string | null;
        modelNumber: string | null;
        serialNumber: string | null;
        purchaseDate: string | null;
        purchasePrice: number | null;
        invoiceNumber: string | null;
        sellerName: string | null;
        warrantyDurationMonths: number | null;
        warrantyExpiryDate: string | null;
        suggestedCategory: 'electronics' | 'appliances' | 'accessories' | 'vehicles' | 'others';
        missingFields: string[];
        extractionNotes: string;
      };
      pendingDocument: {
        storageKey: string;
        fileName: string;
        mimeType: string;
        fileSize: number;
      };
    }>(res);
  },

  async runRepairAssistant(productId: number, issueDescription: string) {
    const res = await authFetch('/api/ai/repair-assistant', {
      method: 'POST',
      body: JSON.stringify({ productId, issueDescription }),
    });
    return parseApiResponse<{
      analysis: {
        possibleCauses: string[];
        safeTroubleshootingSteps: string[];
        safetyWarnings: string[];
        recommendedSolutions: string[];
        estimatedRepairCostRange: {
          min: number | null;
          max: number | null;
          currency: string;
          isUncertain: boolean;
          note: string;
        };
        warrantyEligibilityGuidance: string;
        professionalServiceRecommendation: string;
      };
    }>(res);
  },

  async runRepairVsReplace(payload: {
    productId: number;
    originalPurchasePrice: number;
    productAgeMonths: number;
    estimatedRepairCost: number;
    replacementCost: number;
    expectedRemainingLifespanMonths: number;
  }) {
    const res = await authFetch('/api/ai/repair-vs-replace', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse<{
      result: {
        recommendation: 'repair' | 'replace' | 'claim_warranty';
        headline: string;
        estimatedSavings: number;
        repairTotalCost: number;
        replaceNetCost: number;
        annualizedRepairCost: number;
        annualizedReplaceCost: number;
        detailedReasoning: string;
        keyFactors: string[];
        caveats: string;
      };
    }>(res);
  },

  async runResaleEstimator(productId: number, condition: string) {
    const res = await authFetch('/api/ai/resale-estimator', {
      method: 'POST',
      body: JSON.stringify({ productId, condition }),
    });
    return parseApiResponse<{
      estimate: {
        estimatedMinPrice: number;
        estimatedMaxPrice: number;
        estimatedMidPrice: number;
        retentionPercent: number;
        estimateDisclaimer: string;
        valuationFactors: string[];
        sellingTips: string[];
        depreciationProjection: { yearLabel: string; estimatedValue: number }[];
      };
      ageMonths: number;
    }>(res);
  },

  async generateWarrantyClaim(payload: {
    productId: number;
    issueDescription: string;
    requestedResolution: string;
  }) {
    const res = await authFetch('/api/ai/warranty-claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse<{
      draft: {
        subject: string;
        body: string;
        attachmentsChecklist: string[];
        missingInfoWarnings: string[];
      };
    }>(res);
  },

  async getMaintenanceSuggestions(productId: number) {
    const res = await authFetch('/api/ai/maintenance-suggestions', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    });
    return parseApiResponse<{
      suggestions: {
        title: string;
        recommendedInterval: string;
        suggestedDaysFromNow: number;
        priority: 'high' | 'medium' | 'low';
        estimatedCostNote: string;
        rationale: string;
      }[];
    }>(res);
  },

  async getEwasteGuidance(productId: number, location?: string) {
    const res = await authFetch('/api/ai/ewaste-guidance', {
      method: 'POST',
      body: JSON.stringify({ productId, location }),
    });
    return parseApiResponse<{
      guidance: {
        disposalSummary: string;
        hazardousMaterials: string[];
        dataWipeAndPrepSteps: string[];
        recyclingInstructions: string[];
        donationAndReuseOptions: string[];
        authorizedCenterGuidance: string;
        locationDataDisclaimer: string;
      };
    }>(res);
  },

  async getSmartInsights() {
    const res = await authFetch('/api/ai/smart-insights', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return parseApiResponse<{
      portfolioSummary: string;
      insights: {
        title: string;
        summary: string;
        category: string;
        severity: 'urgent' | 'recommended' | 'info';
        productId: number | null;
        productName: string | null;
        suggestedAction: string;
      }[];
    }>(res);
  },
};
