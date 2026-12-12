import type { ProductCategory, ProductCondition, WarrantyComputation } from '../lib/warranty.ts';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  authProvider: string;
  phone: string | null;
  location: string | null;
  currency: string;
}

export interface ProductRecord {
  id: number;
  userId: number;
  name: string;
  brand: string;
  modelNumber: string | null;
  serialNumber: string | null;
  category: ProductCategory;
  purchaseDate: string | null;
  purchasePrice: number;
  invoiceNumber: string | null;
  sellerName: string | null;
  warrantyDurationMonths: number | null;
  warrantyExpiryDate: string | null;
  condition: ProductCondition;
  imageUrl: string | null;
  notes: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  warranty: WarrantyComputation;
  estimatedCurrentValue: number;
  repairCount?: number;
  repairTotalCost?: number;
  upcomingMaintenanceCount?: number;
}

export interface ProductDocument {
  id: number;
  productId: number;
  docType: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export interface RepairRecord {
  id: number;
  productId: number;
  issueTitle: string;
  description: string | null;
  repairDate: string;
  cost: number;
  coveredByWarranty: boolean;
  serviceProvider: string | null;
  status: string;
  createdAt: string;
}

export interface MaintenanceRecord {
  id: number;
  productId: number;
  title: string;
  description: string | null;
  scheduledDate: string;
  completedDate: string | null;
  cost: number;
  status: string;
  reminderDaysBefore: number;
  serviceProvider: string | null;
  isOverdue?: boolean;
  productName?: string;
  productBrand?: string;
}

export interface ActivityRecord {
  id: number;
  productId: number | null;
  actionType: string;
  title: string;
  details: string | null;
  createdAt: string;
}

export interface WarrantyReminder {
  productId: number;
  productName: string;
  brand: string;
  expiryDate: string;
  daysRemaining: number;
  reminderTier: 30 | 15 | 7 | 1;
}

export interface DashboardSummary {
  stats: {
    totalProducts: number;
    activeWarranties: number;
    expiringSoonCount: number;
    expiredWarranties: number;
    unknownWarranties: number;
    totalPurchaseExpenses: number;
    totalRepairExpenses: number;
    totalMaintenanceExpenses: number;
    estimatedTotalAssetValue: number;
    potentialWarrantySavings: number;
    upcomingMaintenanceCount: number;
    hasDemoData: boolean;
  };
  reminders: WarrantyReminder[];
  upcomingMaintenance: MaintenanceRecord[];
  recentActivities: ActivityRecord[];
  charts: {
    monthlyExpenses: { month: string; purchaseAmount: number; serviceAmount: number }[];
    categorySpending: { category: string; amount: number }[];
    warrantyDistribution: { name: string; value: number; color: string }[];
    depreciationBreakdown: { name: string; purchasePrice: number; estimatedValue: number }[];
  };
}

export interface ProductPassportPayload {
  product: ProductRecord;
  documents: ProductDocument[];
  repairs: RepairRecord[];
  maintenance: MaintenanceRecord[];
  timeline: { date: string; type: string; title: string; subtitle: string }[];
}

export type AppSection =
  | 'dashboard'
  | 'products'
  | 'product-detail'
  | 'scan-invoice'
  | 'warranty-tracker'
  | 'repair-assistant'
  | 'repair-vs-replace'
  | 'resale-estimator'
  | 'maintenance'
  | 'ai-insights'
  | 'analytics'
  | 'ewaste'
  | 'settings';
