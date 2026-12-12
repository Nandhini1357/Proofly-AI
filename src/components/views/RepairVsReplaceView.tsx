import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Scale } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../lib/api.ts';
import { formatCurrency } from '../../lib/warranty.ts';
import type { AppSection, ProductRecord, UserProfile } from '../../types/proofly.ts';
import { WarrantyIndicator } from '../WarrantyIndicator.tsx';
import { useToast } from '../Toast.tsx';

interface RepairVsReplaceViewProps {
  user: UserProfile;
  products: ProductRecord[];
  onNavigate: (section: AppSection, productId?: number) => void;
}

function calcAgeMonths(purchaseDate?: string | null): number {
  if (!purchaseDate || !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) return 12;
  const [y, m, d] = purchaseDate.split('-').map(Number);
  return Math.max(0, Math.round((Date.now() - Date.UTC(y, m - 1, d)) / (1000 * 60 * 60 * 24 * 30.44)));
}

export function RepairVsReplaceView({ user, products, onNavigate }: RepairVsReplaceViewProps) {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number>(products[0]?.id || 0);
  const selectedProduct = products.find((p) => p.id === (selectedId || products[0]?.id));

  const [originalPurchasePrice, setOriginalPurchasePrice] = useState('0');
  const [productAgeMonths, setProductAgeMonths] = useState('12');
  const [estimatedRepairCost, setEstimatedRepairCost] = useState('250');
  const [replacementCost, setReplacementCost] = useState('0');
  const [expectedRemainingLifespanMonths, setExpectedRemainingLifespanMonths] = useState('24');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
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
  } | null>(null);

  useEffect(() => {
    if (!selectedProduct) return;
    setOriginalPurchasePrice(String(selectedProduct.purchasePrice || 0));
    setProductAgeMonths(String(calcAgeMonths(selectedProduct.purchaseDate)));
    setEstimatedRepairCost(String(Math.max(75, Math.round((selectedProduct.purchasePrice || 500) * 0.2))));
    setReplacementCost(String(selectedProduct.purchasePrice || 500));
    setExpectedRemainingLifespanMonths('24');
    setResult(null);
  }, [selectedProduct?.id]);

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setLoading(true);
    try {
      const res = await api.runRepairVsReplace({
        productId: selectedProduct.id,
        originalPurchasePrice: Number(originalPurchasePrice) || 0,
        productAgeMonths: Number(productAgeMonths) || 0,
        estimatedRepairCost: Number(estimatedRepairCost) || 0,
        replacementCost: Number(replacementCost) || 0,
        expectedRemainingLifespanMonths: Number(expectedRemainingLifespanMonths) || 12,
      });
      setResult(res.result);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Analysis failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? [
        {
          metric: 'Upfront Cost',
          Repair: Math.round(result.repairTotalCost),
          Replace: Math.round(result.replaceNetCost),
        },
        {
          metric: 'Annualized Cost',
          Repair: Math.round(result.annualizedRepairCost),
          Replace: Math.round(result.annualizedReplaceCost),
        },
      ]
    : [];

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          AI Repair vs. Replacement Analyzer
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Compare repair quotes against replacement prices using your warranty status, repair
          history, and editable financial assumptions.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="p-8 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Add a product first to run repair versus replacement economics.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="mt-4 px-4 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 text-white text-sm font-medium cursor-pointer"
          >
            Go to My Products
          </button>
        </div>
      ) : (
        <>
          <form
            onSubmit={handleAnalyze}
            className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Product
                </label>
                <select
                  value={selectedProduct?.id ?? ''}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.brand} {p.name}
                    </option>
                  ))}
                </select>
              </div>
              {selectedProduct && (
                <div className="pb-1 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                  <WarrantyIndicator warranty={selectedProduct.warranty} />
                  <p className="tabular-nums">
                    Prior repairs logged: {selectedProduct.repairCount ?? 0} (
                    {formatCurrency(selectedProduct.repairTotalCost ?? 0, user.currency)})
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Original Price ({user.currency})
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={originalPurchasePrice}
                  onChange={(e) => setOriginalPurchasePrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Product Age (Months)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={productAgeMonths}
                  onChange={(e) => setProductAgeMonths(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Est. Repair Cost ({user.currency})
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={estimatedRepairCost}
                  onChange={(e) => setEstimatedRepairCost(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Replacement Cost ({user.currency})
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={replacementCost}
                  onChange={(e) => setReplacementCost(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Remaining Life (Months)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={expectedRemainingLifespanMonths}
                  onChange={(e) => setExpectedRemainingLifespanMonths(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scale className="w-4 h-4" />}
              <span>{loading ? 'Analyzing Economics...' : 'Compare Repair vs. Replace'}</span>
            </button>
          </form>

          {result && (
            <div className="space-y-6">
              <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2">
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                    Recommendation:{' '}
                    {result.recommendation === 'claim_warranty'
                      ? 'File Warranty Claim First'
                      : result.recommendation === 'repair'
                        ? 'Repair Existing Product'
                        : 'Replace Product'}
                  </p>
                  <h2 className="mt-1.5 text-xl font-bold text-[#0B172A] dark:text-white">
                    {result.headline}
                  </h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {result.detailedReasoning}
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-col justify-center">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Savings</p>
                  <p className="mt-1 font-mono text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatCurrency(result.estimatedSavings, user.currency)}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Annualized: {formatCurrency(result.annualizedRepairCost, user.currency)}/yr
                    repair vs. {formatCurrency(result.annualizedReplaceCost, user.currency)}/yr
                    replace
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h3 className="text-base font-semibold text-[#0B172A] dark:text-white mb-4">
                    Cost Comparison Chart
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                        <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                        <Tooltip formatter={(val) => formatCurrency(Number(val), user.currency)} />
                        <Bar dataKey="Repair" fill="#0D9488" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Replace" fill="#0B172A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-4">
                  <h3 className="text-base font-semibold text-[#0B172A] dark:text-white">
                    Key Decision Factors
                  </h3>
                  <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {result.keyFactors.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                  <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <strong>Assumptions note:</strong> {result.caveats}
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
