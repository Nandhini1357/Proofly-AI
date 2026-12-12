import { useMemo, useState, type FormEvent } from 'react';
import {
  Edit2,
  Eye,
  FileScan,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import {
  calculateWarrantyExpiry,
  formatCurrency,
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  validateProductPayload,
  type ProductCategory,
  type ProductCondition,
} from '../../lib/warranty.ts';
import type { AppSection, ProductRecord, UserProfile } from '../../types/proofly.ts';
import { SecureImage } from '../SecureImage.tsx';
import { WarrantyIndicator } from '../WarrantyIndicator.tsx';
import { useToast } from '../Toast.tsx';

interface ProductsViewProps {
  user: UserProfile;
  products: ProductRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNavigate: (section: AppSection, productId?: number) => void;
}

interface ProductFormState {
  name: string;
  brand: string;
  modelNumber: string;
  serialNumber: string;
  category: ProductCategory;
  purchaseDate: string;
  purchasePrice: string;
  invoiceNumber: string;
  sellerName: string;
  warrantyDurationMonths: string;
  warrantyExpiryDate: string;
  condition: ProductCondition;
  notes: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  brand: '',
  modelNumber: '',
  serialNumber: '',
  category: 'electronics',
  purchaseDate: new Date().toISOString().slice(0, 10),
  purchasePrice: '',
  invoiceNumber: '',
  sellerName: '',
  warrantyDurationMonths: '12',
  warrantyExpiryDate: '',
  condition: 'excellent',
  notes: '',
};

export function ProductsView({
  user,
  products,
  loading,
  onRefresh,
  onNavigate,
}: ProductsViewProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setImageFile(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: ProductRecord) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      brand: product.brand,
      modelNumber: product.modelNumber || '',
      serialNumber: product.serialNumber || '',
      category: product.category,
      purchaseDate: product.purchaseDate || '',
      purchasePrice: String(product.purchasePrice ?? ''),
      invoiceNumber: product.invoiceNumber || '',
      sellerName: product.sellerName || '',
      warrantyDurationMonths:
        product.warrantyDurationMonths !== null && product.warrantyDurationMonths !== undefined
          ? String(product.warrantyDurationMonths)
          : '',
      warrantyExpiryDate: product.warrantyExpiryDate || '',
      condition: product.condition,
      notes: product.notes || '',
    });
    setImageFile(null);
    setFormError(null);
    setModalOpen(true);
  };

  const computedExpiryPreview = useMemo(() => {
    if (form.warrantyExpiryDate) return form.warrantyExpiryDate;
    return calculateWarrantyExpiry(
      form.purchaseDate,
      form.warrantyDurationMonths ? Number(form.warrantyDurationMonths) : null,
    );
  }, [form.purchaseDate, form.warrantyDurationMonths, form.warrantyExpiryDate]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      modelNumber: form.modelNumber.trim() || null,
      serialNumber: form.serialNumber.trim() || null,
      category: form.category,
      purchaseDate: form.purchaseDate.trim() || null,
      purchasePrice: Number(form.purchasePrice) || 0,
      invoiceNumber: form.invoiceNumber.trim() || null,
      sellerName: form.sellerName.trim() || null,
      warrantyDurationMonths:
        form.warrantyDurationMonths.trim() !== '' ? Number(form.warrantyDurationMonths) : null,
      warrantyExpiryDate: form.warrantyExpiryDate.trim() || null,
      condition: form.condition,
      notes: form.notes.trim() || null,
    };

    const validation = validateProductPayload(payload);
    if (!validation.valid) {
      setFormError(validation.errors.join(' '));
      return;
    }

    setSaving(true);
    try {
      let productId: number;
      if (editingProduct) {
        const res = await api.updateProduct(editingProduct.id, payload);
        productId = res.product.id;
        toast('Product updated successfully.', 'success');
      } else {
        const res = await api.createProduct(payload);
        productId = res.product.id;
        toast('Product registered in your vault.', 'success');
      }

      if (imageFile) {
        await api.uploadProductImage(productId, imageFile);
      }

      setModalOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: ProductRecord) => {
    try {
      await api.deleteProduct(product.id);
      toast(`Deleted ${product.brand} ${product.name}.`, 'info');
      await onRefresh();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not delete product.', 'error');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && p.warranty.status !== statusFilter) return false;
        if (q) {
          const haystack = `${p.name} ${p.brand} ${p.modelNumber || ''} ${p.serialNumber || ''} ${p.sellerName || ''} ${p.invoiceNumber || ''}`.toLowerCase();
          return haystack.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_desc') return b.purchasePrice - a.purchasePrice;
        if (sortBy === 'price_asc') return a.purchasePrice - b.purchasePrice;
        if (sortBy === 'warranty_asc') {
          const da = a.warranty.daysRemaining ?? 999999;
          const db = b.warranty.daysRemaining ?? 999999;
          return da - db;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [products, search, categoryFilter, statusFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
            My Products
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage registered purchases, invoices, warranties, and digital product passports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('scan-invoice')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2D] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-[#0B172A] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileScan className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Scan Invoice</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Manually</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product, brand, model, serial, or invoice number..."
            className="w-full pl-10 pr-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
          >
            <option value="all">All Categories</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by warranty status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
          >
            <option value="all">All Warranties</option>
            <option value="active">Active</option>
            <option value="expiring_soon">Expiring Soon</option>
            <option value="expired">Expired</option>
            <option value="unknown">Unknown</option>
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
          >
            <option value="newest">Newest Added</option>
            <option value="warranty_asc">Soonest Warranty Expiry</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="price_asc">Price: Low to High</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 animate-pulse">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-80 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="p-12 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 text-center">
          <p className="text-base font-semibold text-[#0B172A] dark:text-white">
            {products.length === 0 ? 'No products registered yet' : 'No matching products found'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {products.length === 0
              ? 'Scan your first receipt with AI or enter product details manually.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {products.length === 0 && (
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('scan-invoice')}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium cursor-pointer"
              >
                Scan an Invoice
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-[#0B172A] dark:text-white cursor-pointer"
              >
                Add Product Manually
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProducts.map((product) => (
            <article
              key={product.id}
              className="rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col transition-colors hover:border-slate-300 dark:hover:border-slate-700"
            >
              <button
                type="button"
                onClick={() => onNavigate('product-detail', product.id)}
                className="block aspect-4/3 w-full overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer text-left"
              >
                <SecureImage
                  src={product.imageUrl}
                  alt={`${product.brand} ${product.name}`}
                  fallbackLabel={product.brand}
                  className="w-full h-full object-cover transition-transform duration-200 hover:scale-[1.02]"
                />
              </button>

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">
                    {product.brand} · {product.category.charAt(0).toUpperCase() + product.category.slice(1)}
                    {product.isDemo ? ' · Demo' : ''}
                  </span>
                  <span className="font-mono font-semibold text-[#0B172A] dark:text-white tabular-nums shrink-0">
                    {formatCurrency(product.purchasePrice, user.currency)}
                  </span>
                </div>

                <h3 className="mt-1.5 text-base font-semibold text-[#0B172A] dark:text-white line-clamp-1">
                  {product.name}
                </h3>

                <div className="mt-2.5">
                  <WarrantyIndicator warranty={product.warranty} />
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('product-detail', product.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Open Passport</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={`Edit ${product.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(product)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      aria-label={`Delete ${product.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101E]/65 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2
                id="product-modal-title"
                className="text-lg font-bold text-[#0B172A] dark:text-white"
              >
                {editingProduct ? 'Edit Product' : 'Register New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="MacBook Pro 14 M4"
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
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Apple"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ProductCategory })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Model Number
                  </label>
                  <input
                    type="text"
                    value={form.modelNumber}
                    onChange={(e) => setForm({ ...form, modelNumber: e.target.value })}
                    placeholder="A2992"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Serial Number
                  </label>
                  <input
                    type="text"
                    value={form.serialNumber}
                    onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                    placeholder="SN-0092184"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={form.purchaseDate}
                    onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Purchase Price ({user.currency}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                    placeholder="1299"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Physical Condition
                  </label>
                  <select
                    value={form.condition}
                    onChange={(e) =>
                      setForm({ ...form, condition: e.target.value as ProductCondition })
                    }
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
                    Seller / Retailer Name
                  </label>
                  <input
                    type="text"
                    value={form.sellerName}
                    onChange={(e) => setForm({ ...form, sellerName: e.target.value })}
                    placeholder="Authorized Electronics Store"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Invoice Number
                  </label>
                  <input
                    type="text"
                    value={form.invoiceNumber}
                    onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                    placeholder="INV-2026-1042"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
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
                    value={form.warrantyDurationMonths}
                    onChange={(e) => setForm({ ...form, warrantyDurationMonths: e.target.value })}
                    placeholder="12"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Warranty Expiry Date (Optional Override)
                  </label>
                  <input
                    type="date"
                    value={form.warrantyExpiryDate}
                    onChange={(e) => setForm({ ...form, warrantyExpiryDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                  />
                  {computedExpiryPreview && !form.warrantyExpiryDate && (
                    <p className="mt-1 text-xs text-teal-700 dark:text-teal-400 tabular-nums">
                      Auto-calculated expiry: {computedExpiryPreview}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Product Photo (JPG, PNG, WebP — max 10 MB)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:text-xs file:font-medium file:text-[#0B172A] dark:file:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Extended protection plan details, accessories included..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
