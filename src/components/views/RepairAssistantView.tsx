import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Stethoscope,
  Wrench,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatCurrency } from '../../lib/warranty.ts';
import type { AppSection, ProductRecord, UserProfile } from '../../types/proofly.ts';
import { WarrantyIndicator } from '../WarrantyIndicator.tsx';
import { useToast } from '../Toast.tsx';

interface RepairAssistantViewProps {
  user: UserProfile;
  products: ProductRecord[];
  initialProductId?: number;
  onNavigate: (section: AppSection, productId?: number) => void;
}

export function RepairAssistantView({
  user,
  products,
  initialProductId,
  onNavigate,
}: RepairAssistantViewProps) {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number>(initialProductId || products[0]?.id || 0);
  const [issueDescription, setIssueDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<{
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
  } | null>(null);

  const selectedProduct = products.find((p) => p.id === (selectedId || products[0]?.id));

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) {
      toast('Register or select a product first.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await api.runRepairAssistant(selectedProduct.id, issueDescription);
      setAnalysis(res.analysis);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Repair diagnosis failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          AI Repair Assistant
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Select a registered product and describe the symptoms for safe troubleshooting, warranty
          eligibility checks, and transparent repair cost ranges.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="p-8 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Add at least one product before using the AI Repair Assistant.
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
            className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Registered Product *
                </label>
                <select
                  value={selectedProduct?.id ?? ''}
                  onChange={(e) => {
                    setSelectedId(Number(e.target.value));
                    setAnalysis(null);
                  }}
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
                <div className="pb-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Current Warranty Context
                  </p>
                  <WarrantyIndicator warranty={selectedProduct.warranty} />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Describe the Issue *
              </label>
              <textarea
                rows={4}
                required
                minLength={8}
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="Describe symptoms, error codes, noises, when it started, and any recent drops or updates..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Stethoscope className="w-4 h-4" />
              )}
              <span>{loading ? 'Running Diagnostic Analysis...' : 'Diagnose Issue with AI'}</span>
            </button>
          </form>

          {analysis && (
            <div className="space-y-5">
              {/* Safety Warnings */}
              {analysis.safetyWarnings.length > 0 && (
                <div className="p-5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                  <h2 className="text-sm font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Safety Precautions</span>
                  </h2>
                  <ul className="mt-2.5 space-y-1.5 text-sm text-rose-900 dark:text-rose-200 list-disc pl-5">
                    {analysis.safetyWarnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Cost & Warranty Guidance */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Estimated Repair Cost Range{' '}
                    {analysis.estimatedRepairCostRange.isUncertain ? '· Uncertain Estimate' : ''}
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0B172A] dark:text-white tabular-nums">
                    {analysis.estimatedRepairCostRange.min !== null &&
                    analysis.estimatedRepairCostRange.max !== null
                      ? `${formatCurrency(analysis.estimatedRepairCostRange.min, user.currency)} – ${formatCurrency(analysis.estimatedRepairCostRange.max, user.currency)}`
                      : 'Inspection Required'}
                  </p>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {analysis.estimatedRepairCostRange.note}
                  </p>
                </div>

                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h2 className="text-sm font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Warranty Eligibility Guidance</span>
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {analysis.warrantyEligibilityGuidance}
                  </p>
                  {selectedProduct && selectedProduct.warranty.status !== 'expired' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('warranty-tracker', selectedProduct.id)}
                      className="mt-3 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Open Warranty Claim Generator
                    </button>
                  )}
                </div>
              </div>

              {/* Causes & Troubleshooting */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
                    Possible Causes
                  </h2>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {analysis.possibleCauses.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
                    Safe Troubleshooting Steps
                  </h2>
                  <ol className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5">
                    {analysis.safeTroubleshootingSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* Recommended Solutions & Professional Service */}
              <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Recommended Solutions</span>
                  </h2>
                  <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {analysis.recommendedSolutions.map((sol, i) => (
                      <li key={i}>{sol}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-slate-500" />
                    <span>When to Seek Professional Service</span>
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {analysis.professionalServiceRecommendation}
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
