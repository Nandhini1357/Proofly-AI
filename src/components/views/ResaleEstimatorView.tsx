import { useEffect, useState, type FormEvent } from 'react';
import { Info, Loader2, TrendingDown } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../lib/api.ts';
import { formatCurrency, PRODUCT_CONDITIONS, type ProductCondition } from '../../lib/warranty.ts';
import type { AppSection, ProductRecord, UserProfile } from '../../types/proofly.ts';
import { useToast } from '../Toast.tsx';

interface ResaleEstimatorViewProps {
  user: UserProfile;
  products: ProductRecord[];
  onNavigate: (section: AppSection, productId?: number) => void;
}

export function ResaleEstimatorView({ user, products, onNavigate }: ResaleEstimatorViewProps) {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number>(products[0]?.id || 0);
  const selectedProduct = products.find((p) => p.id === (selectedId || products[0]?.id));
  const [condition, setCondition] = useState<ProductCondition>(
    selectedProduct?.condition || 'good',
  );
  const [loading, setLoading] = useState(false);
  const [estimate, setEstimate] = useState<{
    estimatedMinPrice: number;
    estimatedMaxPrice: number;
    estimatedMidPrice: number;
    retentionPercent: number;
    estimateDisclaimer: string;
    valuationFactors: string[];
    sellingTips: string[];
    depreciationProjection: { yearLabel: string; estimatedValue: number }[];
  } | null>(null);

  useEffect(() => {
    if (selectedProduct) {
      setCondition(selectedProduct.condition);
      setEstimate(null);
    }
  }, [selectedProduct?.id]);

  const handleEstimate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setLoading(true);
    try {
      const res = await api.runResaleEstimator(selectedProduct.id, condition);
      setEstimate(res.estimate);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Resale estimation failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          AI Resale Value Estimator
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Model an estimated private-party resale range and depreciation curve from purchase price,
          age, condition, repair history, and warranty coverage.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="p-8 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Register a product first to estimate its resale value.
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
            onSubmit={handleEstimate}
            className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
          >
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
                    {p.brand} {p.name} ({formatCurrency(p.purchasePrice, user.currency)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Current Physical Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ProductCondition)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
              >
                {PRODUCT_CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
              <span>{loading ? 'Estimating Value...' : 'Estimate Resale Value'}</span>
            </button>
          </form>

          {estimate && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <Info className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Modeled Estimate Notice:</strong> {estimate.estimateDisclaimer}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Estimated Price Range
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0B172A] dark:text-white tabular-nums">
                    {formatCurrency(estimate.estimatedMinPrice, user.currency)} –{' '}
                    {formatCurrency(estimate.estimatedMaxPrice, user.currency)}
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Expected Midpoint Value
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                    {formatCurrency(estimate.estimatedMidPrice, user.currency)}
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Retained Value Ratio
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0B172A] dark:text-white tabular-nums">
                    {Math.round(estimate.retentionPercent)}%
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-semibold text-[#0B172A] dark:text-white mb-4">
                  Projected Depreciation Curve
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={estimate.depreciationProjection}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                      <XAxis dataKey="yearLabel" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip formatter={(v) => formatCurrency(Number(v), user.currency)} />
                      <Line
                        type="monotone"
                        dataKey="estimatedValue"
                        name="Estimated Value"
                        stroke="#0D9488"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#0D9488' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h3 className="text-base font-semibold text-[#0B172A] dark:text-white">
                    Valuation Factors
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {estimate.valuationFactors.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h3 className="text-base font-semibold text-[#0B172A] dark:text-white">
                    Tips to Maximize Resale Value
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {estimate.sellingTips.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
