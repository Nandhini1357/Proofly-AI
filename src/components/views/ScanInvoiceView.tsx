import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, FileScan, Loader2, Upload } from 'lucide-react';
import { api } from '../../lib/api.ts';
import {
  calculateWarrantyExpiry,
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  validateProductPayload,
  type ProductCategory,
  type ProductCondition,
} from '../../lib/warranty.ts';
import type { AppSection, UserProfile } from '../../types/proofly.ts';
import { useToast } from '../Toast.tsx';

interface ScanInvoiceViewProps {
  user: UserProfile;
  onRefresh: () => Promise<void>;
  onNavigate: (section: AppSection, productId?: number) => void;
}

export function ScanInvoiceView({ user, onRefresh, onNavigate }: ScanInvoiceViewProps) {
  const { toast } = useToast();
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [extractionNotes, setExtractionNotes] = useState<string | null>(null);
  const [pendingDocument, setPendingDocument] = useState<{
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  } | null>(null);
  const [scanned, setScanned] = useState(false);

  // Editable form state populated from Gemini extraction (never invented)
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [category, setCategory] = useState<ProductCategory>('electronics');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [warrantyDurationMonths, setWarrantyDurationMonths] = useState('');
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState('');
  const [condition, setCondition] = useState<ProductCondition>('excellent');
  const [notes, setNotes] = useState('');

  const computedExpiry = useMemo(() => {
    if (warrantyExpiryDate) return warrantyExpiryDate;
    return calculateWarrantyExpiry(
      purchaseDate,
      warrantyDurationMonths ? Number(warrantyDurationMonths) : null,
    );
  }, [purchaseDate, warrantyDurationMonths, warrantyExpiryDate]);

  const handleFileSelected = async (file?: File) => {
    if (!file) return;
    setScanError(null);

    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setScanError('Please upload a PDF, JPG, or PNG invoice file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setScanError('File exceeds the 10 MB upload limit.');
      return;
    }

    setScanning(true);
    try {
      const { extracted, pendingDocument: savedDoc } = await api.scanInvoice(file);
      setName(extracted.productName ?? '');
      setBrand(extracted.brand ?? '');
      setModelNumber(extracted.modelNumber ?? '');
      setSerialNumber(extracted.serialNumber ?? '');
      setCategory(extracted.suggestedCategory ?? 'electronics');
      setPurchaseDate(extracted.purchaseDate ?? '');
      setPurchasePrice(
        extracted.purchasePrice !== null && extracted.purchasePrice !== undefined
          ? String(extracted.purchasePrice)
          : '',
      );
      setInvoiceNumber(extracted.invoiceNumber ?? '');
      setSellerName(extracted.sellerName ?? '');
      setWarrantyDurationMonths(
        extracted.warrantyDurationMonths !== null && extracted.warrantyDurationMonths !== undefined
          ? String(extracted.warrantyDurationMonths)
          : '',
      );
      setWarrantyExpiryDate(extracted.warrantyExpiryDate ?? '');
      setMissingFields(extracted.missingFields ?? []);
      setExtractionNotes(extracted.extractionNotes ?? null);
      setPendingDocument(savedDoc);
      setScanned(true);
      toast('Invoice analyzed by Gemini AI. Review missing fields before saving.', 'success');
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Invoice scanning failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setScanError(null);

    const payload = {
      name: name.trim(),
      brand: brand.trim(),
      modelNumber: modelNumber.trim() || null,
      serialNumber: serialNumber.trim() || null,
      category,
      purchaseDate: purchaseDate.trim() || null,
      purchasePrice: Number(purchasePrice) || 0,
      invoiceNumber: invoiceNumber.trim() || null,
      sellerName: sellerName.trim() || null,
      warrantyDurationMonths:
        warrantyDurationMonths.trim() !== '' ? Number(warrantyDurationMonths) : null,
      warrantyExpiryDate: warrantyExpiryDate.trim() || null,
      condition,
      notes: notes.trim() || null,
      pendingDocument,
    };

    const validation = validateProductPayload(payload);
    if (!validation.valid) {
      setScanError(validation.errors.join(' '));
      return;
    }

    setSaving(true);
    try {
      const { product } = await api.createProduct(payload);
      await onRefresh();
      toast('Product and private invoice saved to your vault.', 'success');
      onNavigate('product-detail', product.id);
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Failed to save scanned product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          AI Invoice Scanner
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Upload a PDF, JPG, or PNG invoice. Gemini extracts only verified facts visible on the
          document and asks you to complete any missing fields.
        </p>
      </div>

      {/* Upload Dropzone */}
      <label
        className={`block p-8 rounded-2xl border-2 border-dashed transition-colors text-center cursor-pointer ${
          scanning
            ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/20'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2D] hover:border-teal-500'
        }`}
      >
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          disabled={scanning}
          onChange={(e) => handleFileSelected(e.target.files?.[0])}
          className="hidden"
        />
        <div className="flex flex-col items-center">
          {scanning ? (
            <>
              <Loader2 className="w-8 h-8 text-teal-600 dark:text-teal-400 animate-spin" />
              <p className="mt-3 text-sm font-semibold text-[#0B172A] dark:text-white">
                Analyzing invoice with Gemini AI...
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Extracting product details, purchase price, seller, and warranty terms
              </p>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <Upload className="w-6 h-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[#0B172A] dark:text-white">
                Click to upload an invoice or receipt
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Supports PDF, JPG, and PNG files up to 10 MB · Stored privately in your vault
              </p>
            </>
          )}
        </div>
      </label>

      {scanError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{scanError}</span>
        </div>
      )}

      {scanned && (
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
                <FileScan className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Review Extracted Invoice Details</span>
              </h2>
              {extractionNotes && (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{extractionNotes}</p>
              )}
            </div>
            {pendingDocument && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Attached: {pendingDocument.fileName}</span>
              </span>
            )}
          </div>

          {missingFields.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
              <p className="font-semibold">
                Missing details not found on the invoice (please fill in if known):
              </p>
              <p className="mt-1">{missingFields.join(' · ')}</p>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter product name if not extracted"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Brand *
                </label>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Enter brand"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Model Number
                </label>
                <input
                  type="text"
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                  placeholder="Not on invoice"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Serial Number
                </label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="Not on invoice"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Purchase Date
                </label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Purchase Amount ({user.currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Condition
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ProductCondition)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                >
                  {PRODUCT_CONDITIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Invoice Number
                </label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Seller Name
                </label>
                <input
                  type="text"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Warranty Duration (Months)
                </label>
                <input
                  type="number"
                  min="0"
                  max="360"
                  value={warrantyDurationMonths}
                  onChange={(e) => setWarrantyDurationMonths(e.target.value)}
                  placeholder="Leave blank if unknown"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Warranty Expiry Date
                </label>
                <input
                  type="date"
                  value={warrantyExpiryDate}
                  onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                />
                {computedExpiry && !warrantyExpiryDate && (
                  <p className="mt-1 text-xs text-teal-700 dark:text-teal-400 tabular-nums">
                    Auto-calculated expiry: {computedExpiry}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional details..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
              />
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setScanned(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving to Vault...' : 'Save Product & Attach Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
