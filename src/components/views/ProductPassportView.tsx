import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  Download,
  FileDown,
  FileText,
  Mail,
  Plus,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import { exportProductPassportPdf } from '../../lib/passportPdf.ts';
import { formatCurrency } from '../../lib/warranty.ts';
import type { AppSection, ProductPassportPayload, UserProfile } from '../../types/proofly.ts';
import { SecureImage } from '../SecureImage.tsx';
import { WarrantyIndicator } from '../WarrantyIndicator.tsx';
import { useToast } from '../Toast.tsx';

interface ProductPassportViewProps {
  user: UserProfile;
  productId: number;
  onBack: () => void;
  onRefreshAll: () => Promise<void>;
  onNavigate: (section: AppSection, productId?: number) => void;
}

export function ProductPassportView({
  user,
  productId,
  onBack,
  onRefreshAll,
  onNavigate,
}: ProductPassportViewProps) {
  const { toast } = useToast();
  const [passport, setPassport] = useState<ProductPassportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Document upload
  const [docType, setDocType] = useState('invoice');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Repair log form
  const [repairOpen, setRepairOpen] = useState(false);
  const [issueTitle, setIssueTitle] = useState('');
  const [repairDate, setRepairDate] = useState(new Date().toISOString().slice(0, 10));
  const [repairCost, setRepairCost] = useState('0');
  const [coveredByWarranty, setCoveredByWarranty] = useState(false);
  const [serviceProvider, setServiceProvider] = useState('');
  const [repairDesc, setRepairDesc] = useState('');
  const [savingRepair, setSavingRepair] = useState(false);

  const loadPassport = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getProductPassport(productId);
      setPassport(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load product passport.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPassport();
  }, [productId]);

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    try {
      await api.uploadProductImage(productId, file);
      toast('Product photo updated.', 'success');
      await loadPassport();
      await onRefreshAll();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Photo upload failed.', 'error');
    }
  };

  const handleDocUpload = async (file?: File) => {
    if (!file) return;
    setUploadingDoc(true);
    try {
      await api.uploadProductDocument(productId, file, docType);
      toast('Document archived securely.', 'success');
      await loadPassport();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Document upload failed.', 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDownloadDoc = async (docId: number, fileName: string) => {
    try {
      const blob = await api.downloadDocumentBlob(docId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleDeleteDoc = async (docId: number) => {
    try {
      await api.deleteDocument(docId);
      toast('Document removed.', 'info');
      await loadPassport();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not delete document.', 'error');
    }
  };

  const handleAddRepair = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRepair(true);
    try {
      await api.createRepair({
        productId,
        issueTitle,
        repairDate,
        cost: Number(repairCost) || 0,
        coveredByWarranty,
        serviceProvider,
        description: repairDesc,
      });
      setIssueTitle('');
      setRepairCost('0');
      setServiceProvider('');
      setRepairDesc('');
      setRepairOpen(false);
      toast('Repair record saved.', 'success');
      await loadPassport();
      await onRefreshAll();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not save repair.', 'error');
    } finally {
      setSavingRepair(false);
    }
  };

  const handleDeleteRepair = async (id: number) => {
    try {
      await api.deleteRepair(id);
      toast('Repair entry removed.', 'info');
      await loadPassport();
      await onRefreshAll();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to delete repair.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800" />
        <div className="h-64 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800" />
      </div>
    );
  }

  if (error || !passport) {
    return (
      <div className="p-8 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 text-center">
        <p className="text-sm text-rose-600 dark:text-rose-400">{error || 'Product not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 px-4 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 text-white text-sm font-medium cursor-pointer"
        >
          Back to My Products
        </button>
      </div>
    );
  }

  const { product, documents, repairs, maintenance, timeline } = passport;
  const totalRepairSpend = repairs.reduce((s, r) => s + (Number(r.cost) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to My Products</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('warranty-tracker', product.id)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2D] text-xs font-semibold text-[#0B172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Draft Warranty Claim</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('repair-assistant', product.id)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2D] text-xs font-semibold text-[#0B172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>AI Repair Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportProductPassportPdf(passport, user);
              toast('Digital Product Passport exported as PDF.', 'success');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF Passport</span>
          </button>
        </div>
      </div>

      {/* Passport Hero Card */}
      <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          <div className="aspect-4/3 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <SecureImage
              src={product.imageUrl}
              alt={`${product.brand} ${product.name}`}
              fallbackLabel={product.brand}
              className="w-full h-full object-cover"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
            <Camera className="w-3.5 h-3.5" />
            <span>Upload / replace product photo</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
            />
          </label>
        </div>

        <div className="lg:col-span-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Digital Product Passport · {product.brand} ·{' '}
              {product.category.charAt(0).toUpperCase() + product.category.slice(1)}
              {product.isDemo ? ' · Demonstration Record' : ''}
            </p>
            <h1 className="mt-1.5 text-2xl font-bold text-[#0B172A] dark:text-white">
              {product.name}
            </h1>
            <div className="mt-2.5">
              <WarrantyIndicator warranty={product.warranty} />
            </div>

            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Purchase Price</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[#0B172A] dark:text-white tabular-nums">
                  {formatCurrency(product.purchasePrice, user.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Purchase Date</dt>
                <dd className="mt-0.5 font-mono text-[#0B172A] dark:text-slate-200 tabular-nums">
                  {product.purchaseDate || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Est. Asset Value</dt>
                <dd className="mt-0.5 font-mono text-[#0B172A] dark:text-slate-200 tabular-nums">
                  {formatCurrency(product.estimatedCurrentValue, user.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Model Number</dt>
                <dd className="mt-0.5 font-mono text-[#0B172A] dark:text-slate-200">
                  {product.modelNumber || 'Missing'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Serial Number</dt>
                <dd className="mt-0.5 font-mono text-[#0B172A] dark:text-slate-200">
                  {product.serialNumber || 'Missing'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Condition</dt>
                <dd className="mt-0.5 capitalize text-[#0B172A] dark:text-slate-200">
                  {product.condition}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Seller / Retailer</dt>
                <dd className="mt-0.5 text-[#0B172A] dark:text-slate-200">
                  {product.sellerName || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Invoice Number</dt>
                <dd className="mt-0.5 font-mono text-[#0B172A] dark:text-slate-200">
                  {product.invoiceNumber || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Total Repair Spend</dt>
                <dd className="mt-0.5 font-mono text-[#0B172A] dark:text-slate-200 tabular-nums">
                  {formatCurrency(totalRepairSpend, user.currency)}
                </dd>
              </div>
            </dl>

            {product.notes && (
              <p className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                {product.notes}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Vault Documents & Repair History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Private Document Vault */}
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
                Invoices &amp; Warranty Certificates
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Private files accessible only to your account (PDF, JPG, PNG up to 10 MB)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-xs text-[#0B172A] dark:text-white"
            >
              <option value="invoice">Original Invoice</option>
              <option value="warranty">Warranty Certificate</option>
              <option value="receipt">Service Receipt</option>
              <option value="other">Other Document</option>
            </select>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingDoc ? 'Uploading...' : 'Upload Document'}</span>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploadingDoc}
                onChange={(e) => handleDocUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          {documents.filter((d) => d.docType !== 'product_photo').length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No invoices or warranty certificates attached yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {documents
                .filter((d) => d.docType !== 'product_photo')
                .map((doc) => (
                  <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B172A] dark:text-white truncate">
                          {doc.fileName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 capitalize tabular-nums">
                          {doc.docType} · {Math.max(1, Math.round(doc.fileSize / 1024))} KB
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownloadDoc(doc.id, doc.fileName)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label={`Download ${doc.fileName}`}
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        aria-label={`Delete ${doc.fileName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </div>

        {/* Repair History */}
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
                Repair History &amp; Expenses
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track out-of-pocket repairs and warranty-covered claims
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRepairOpen(!repairOpen)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-[#0B172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Repair</span>
            </button>
          </div>

          {repairOpen && (
            <form
              onSubmit={handleAddRepair}
              className="mb-4 p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <input
                type="text"
                required
                minLength={3}
                value={issueTitle}
                onChange={(e) => setIssueTitle(e.target.value)}
                placeholder="Repair summary (e.g., Battery module replacement)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0B172A] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={repairDate}
                  onChange={(e) => setRepairDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0B172A] dark:text-white"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={repairCost}
                  onChange={(e) => setRepairCost(e.target.value)}
                  placeholder="Cost"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <input
                type="text"
                value={serviceProvider}
                onChange={(e) => setServiceProvider(e.target.value)}
                placeholder="Service center / technician"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0B172A] dark:text-white"
              />
              <textarea
                rows={2}
                value={repairDesc}
                onChange={(e) => setRepairDesc(e.target.value)}
                placeholder="Notes or parts replaced..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0B172A] dark:text-white"
              />
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={coveredByWarranty}
                    onChange={(e) => setCoveredByWarranty(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Covered under warranty
                </label>
                <button
                  type="submit"
                  disabled={savingRepair}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {savingRepair ? 'Saving...' : 'Save Repair'}
                </button>
              </div>
            </form>
          )}

          {repairs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No repairs recorded for this product.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {repairs.map((r) => (
                <li key={r.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#0B172A] dark:text-white">
                      {r.issueTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {r.repairDate} ·{' '}
                      {r.coveredByWarranty
                        ? 'Warranty covered'
                        : formatCurrency(r.cost, user.currency)}
                      {r.serviceProvider ? ` · ${r.serviceProvider}` : ''}
                    </p>
                    {r.description && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {r.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteRepair(r.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Delete repair"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Ownership Timeline & Maintenance Summary */}
      <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
              Ownership Timeline
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chronological lifecycle history ({maintenance.length} maintenance log(s),{' '}
              {repairs.length} repair(s))
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('maintenance')}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            Manage Maintenance
          </button>
        </div>

        {timeline.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add purchase date, warranty, or service records to populate this timeline.
          </p>
        ) : (
          <ol className="space-y-4">
            {timeline.map((event, idx) => (
              <li
                key={idx}
                className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6 pb-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0"
              >
                <span className="font-mono text-xs font-medium text-teal-700 dark:text-teal-400 w-28 shrink-0 tabular-nums">
                  {event.date}
                </span>
                <div>
                  <p className="text-sm font-medium text-[#0B172A] dark:text-white">
                    {event.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {event.subtitle}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
