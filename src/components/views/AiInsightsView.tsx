import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { AppSection, ProductRecord } from '../../types/proofly.ts';
import { useToast } from '../Toast.tsx';

interface AiInsightsViewProps {
  products: ProductRecord[];
  onNavigate: (section: AppSection, productId?: number) => void;
}

export function AiInsightsView({ products, onNavigate }: AiInsightsViewProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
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
  } | null>(null);

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const data = await api.getSmartInsights();
      setResult(data);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to generate AI insights.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
            AI Smart Insights
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Personalized recommendations generated directly from your stored warranties, repair
            spending, missing data, and maintenance schedules.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || products.length === 0}
          onClick={handleAnalyze}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{loading ? 'Analyzing Portfolio...' : 'Analyze My Portfolio'}</span>
        </button>
      </div>

      {products.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 text-center">
          <p className="text-base font-semibold text-[#0B172A] dark:text-white">
            No products stored yet
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Add products or load the demonstration portfolio on the Dashboard so Gemini can analyze
            real records.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="mt-4 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium cursor-pointer"
          >
            Go to Dashboard
          </button>
        </div>
      ) : !result ? (
        <div className="p-8 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            Ready to audit {products.length} registered product(s)
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            Click <strong>Analyze My Portfolio</strong> to run Gemini across your actual PostgreSQL
            records. Proofly checks for expiring warranties, overdue maintenance, products with
            missing warranty coverage, and high repair-to-purchase ratios.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              Portfolio Executive Summary
            </p>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {result.portfolioSummary}
            </p>
          </div>

          <div className="space-y-4">
            {result.insights.map((item, idx) => (
              <div
                key={idx}
                className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  {item.severity === 'urgent' ? (
                    <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  ) : item.severity === 'recommended' ? (
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {item.severity} · {item.category.replace('_', ' ')}
                      {item.productName ? ` · ${item.productName}` : ''}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#0B172A] dark:text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.summary}
                    </p>
                    <p className="mt-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
                      Next step: {item.suggestedAction}
                    </p>
                  </div>
                </div>

                {item.productId && (
                  <button
                    type="button"
                    onClick={() => onNavigate('product-detail', item.productId!)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[#0B172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>Open Product</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
