export type ProductCategory =
  | 'electronics'
  | 'appliances'
  | 'accessories'
  | 'vehicles'
  | 'others';

export type ProductCondition = 'excellent' | 'good' | 'fair' | 'poor';

export type WarrantyStatus = 'active' | 'expiring_soon' | 'expired' | 'unknown';

export const PRODUCT_CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'appliances', label: 'Appliances' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'vehicles', label: 'Vehicles' },
  { value: 'others', label: 'Others' },
];

export const PRODUCT_CONDITIONS: { value: ProductCondition; label: string }[] = [
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
];

export interface WarrantyComputation {
  status: WarrantyStatus;
  label: string;
  expiryDate: string | null;
  daysRemaining: number | null;
  remainingText: string;
  reminderTier: 30 | 15 | 7 | 1 | null;
}

/**
 * Adds exact calendar months to an ISO YYYY-MM-DD purchase date.
 * Returns null if purchaseDate is missing/invalid or durationMonths is not a positive integer.
 */
export function calculateWarrantyExpiry(
  purchaseDate?: string | null,
  durationMonths?: number | null,
): string | null {
  if (!purchaseDate || !durationMonths || durationMonths <= 0) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(purchaseDate.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  const targetMonthIndex = month + Math.round(durationMonths);
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;

  // Clamp day to last valid day of target month (e.g., Jan 31 + 1 month -> Feb 28/29)
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  const isoYear = String(targetYear).padStart(4, '0');
  const isoMonth = String(normalizedMonth + 1).padStart(2, '0');
  const isoDay = String(clampedDay).padStart(2, '0');
  return `${isoYear}-${isoMonth}-${isoDay}`;
}

/**
 * Evaluates warranty status, remaining period, and reminder tier (30/15/7/1 days)
 * against a reference date (defaults to today in UTC).
 */
export function evaluateWarrantyStatus(
  warrantyExpiryDate?: string | null,
  purchaseDate?: string | null,
  warrantyDurationMonths?: number | null,
  referenceDate: Date = new Date(),
): WarrantyComputation {
  const effectiveExpiry =
    warrantyExpiryDate && /^\d{4}-\d{2}-\d{2}$/.test(warrantyExpiryDate.trim())
      ? warrantyExpiryDate.trim()
      : calculateWarrantyExpiry(purchaseDate, warrantyDurationMonths);

  if (!effectiveExpiry) {
    return {
      status: 'unknown',
      label: 'Unknown Warranty',
      expiryDate: null,
      daysRemaining: null,
      remainingText: 'Warranty info missing',
      reminderTier: null,
    };
  }

  const todayUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  );
  const [y, m, d] = effectiveExpiry.split('-').map(Number);
  const expiryUtc = Date.UTC(y, m - 1, d);
  const diffDays = Math.round((expiryUtc - todayUtc) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays);
    return {
      status: 'expired',
      label: 'Expired',
      expiryDate: effectiveExpiry,
      daysRemaining: diffDays,
      remainingText:
        daysAgo >= 365
          ? `Expired ${Math.floor(daysAgo / 365)}y ago`
          : daysAgo >= 30
            ? `Expired ${Math.floor(daysAgo / 30)}mo ago`
            : `Expired ${daysAgo}d ago`,
      reminderTier: null,
    };
  }

  let reminderTier: 30 | 15 | 7 | 1 | null = null;
  if (diffDays <= 1) reminderTier = 1;
  else if (diffDays <= 7) reminderTier = 7;
  else if (diffDays <= 15) reminderTier = 15;
  else if (diffDays <= 30) reminderTier = 30;

  if (diffDays <= 30) {
    return {
      status: 'expiring_soon',
      label: 'Expiring Soon',
      expiryDate: effectiveExpiry,
      daysRemaining: diffDays,
      remainingText:
        diffDays === 0
          ? 'Expires today'
          : diffDays === 1
            ? '1 day remaining'
            : `${diffDays} days remaining`,
      reminderTier,
    };
  }

  const monthsLeft = Math.floor(diffDays / 30);
  const yearsLeft = Math.floor(diffDays / 365);
  const remainingText =
    yearsLeft >= 1
      ? `${yearsLeft}y ${Math.floor((diffDays % 365) / 30)}mo left`
      : `${monthsLeft}mo ${diffDays % 30}d left`;

  return {
    status: 'active',
    label: 'Active',
    expiryDate: effectiveExpiry,
    daysRemaining: diffDays,
    remainingText,
    reminderTier: null,
  };
}

/**
 * Estimates depreciated asset value using transparent category-based annual decay
 * adjusted for physical condition. Clearly labeled in the UI as an estimate.
 */
export function estimateDepreciatedValue(
  purchasePrice: number,
  purchaseDate?: string | null,
  category: string = 'electronics',
  condition: string = 'good',
  referenceDate: Date = new Date(),
): number {
  if (!Number.isFinite(purchasePrice) || purchasePrice <= 0) return 0;

  const annualDecayByCategory: Record<string, number> = {
    electronics: 0.24,
    appliances: 0.14,
    accessories: 0.28,
    vehicles: 0.16,
    others: 0.18,
  };
  const conditionMultiplier: Record<string, number> = {
    excellent: 1.0,
    good: 0.88,
    fair: 0.72,
    poor: 0.48,
  };

  let ageYears = 0.5;
  if (purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
    const [y, m, d] = purchaseDate.split('-').map(Number);
    const diffMs = referenceDate.getTime() - Date.UTC(y, m - 1, d);
    ageYears = Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 365.25));
  }

  const rate = annualDecayByCategory[category] ?? 0.2;
  const condFactor = conditionMultiplier[condition] ?? 0.85;
  const retained = Math.max(0.12, Math.pow(1 - rate, ageYears)) * condFactor;
  return Math.round(purchasePrice * retained);
}

export function formatCurrency(amount: number, currency: string = 'USD'): string {
  const safeCurrency = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'].includes(currency)
    ? currency
    : 'USD';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: 0,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `$${Math.round(amount || 0).toLocaleString('en-US')}`;
  }
}

export function validateProductPayload(input: Record<string, unknown>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const brand = typeof input.brand === 'string' ? input.brand.trim() : '';
  const category = typeof input.category === 'string' ? input.category.trim() : 'electronics';
  const price = Number(input.purchasePrice ?? 0);

  if (name.length < 2 || name.length > 160) {
    errors.push('Product name must be between 2 and 160 characters.');
  }
  if (brand.length < 1 || brand.length > 100) {
    errors.push('Brand name is required (max 100 characters).');
  }
  if (!PRODUCT_CATEGORIES.some((c) => c.value === category)) {
    errors.push('Invalid product category.');
  }
  if (!Number.isFinite(price) || price < 0 || price > 10_000_000) {
    errors.push('Purchase price must be a valid non-negative number.');
  }
  if (
    input.purchaseDate &&
    typeof input.purchaseDate === 'string' &&
    input.purchaseDate.trim() !== '' &&
    !/^\d{4}-\d{2}-\d{2}$/.test(input.purchaseDate.trim())
  ) {
    errors.push('Purchase date must use YYYY-MM-DD format.');
  }
  if (
    input.warrantyExpiryDate &&
    typeof input.warrantyExpiryDate === 'string' &&
    input.warrantyExpiryDate.trim() !== '' &&
    !/^\d{4}-\d{2}-\d{2}$/.test(input.warrantyExpiryDate.trim())
  ) {
    errors.push('Warranty expiry date must use YYYY-MM-DD format.');
  }
  if (
    input.warrantyDurationMonths !== undefined &&
    input.warrantyDurationMonths !== null &&
    input.warrantyDurationMonths !== ''
  ) {
    const months = Number(input.warrantyDurationMonths);
    if (!Number.isInteger(months) || months < 0 || months > 360) {
      errors.push('Warranty duration must be between 0 and 360 months.');
    }
  }

  return { valid: errors.length === 0, errors };
}
