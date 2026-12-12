import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  HeartHandshake,
  Info,
  Loader2,
  MapPin,
  Recycle,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { AppSection, ProductRecord, UserProfile } from '../../types/proofly.ts';
import { useToast } from '../Toast.tsx';

interface EwasteViewProps {
  user: UserProfile;
  products: ProductRecord[];
  onNavigate: (section: AppSection) => void;
}

export function EwasteView({ user, products, onNavigate }: EwasteViewProps) {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number>(products[0]?.id || 0);
  const [location, setLocation] = useState(user.location || '');
  const [loading, setLoading] = useState(false);
  const [guidance, setGuidance] = useState<{
    disposalSummary: string;
    hazardousMaterials: string[];
    dataWipeAndPrepSteps: string[];
    recyclingInstructions: string[];
    donationAndReuseOptions: string[];
    authorizedCenterGuidance: string;
    locationDataDisclaimer: string;
  } | null>(null);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const targetId = selectedId || products[0]?.id;
    if (!targetId) return;
    setLoading(true);
    try {
      const res = await api.getEwasteGuidance(targetId, location);
      setGuidance(res.guidance);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not load e-waste guidance.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          E-Waste &amp; Responsible Disposal
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Environmentally safe disposal checklists, data-wipe steps, hazardous material warnings,
          donation pathways, and certified recycling standards.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="p-8 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Register a product to generate tailored e-waste disposal and donation instructions.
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
            onSubmit={handleGenerate}
            className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Select Product
              </label>
              <select
                value={selectedId || products[0]?.id || ''}
                onChange={(e) => {
                  setSelectedId(Number(e.target.value));
                  setGuidance(null);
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

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                City / Country (Optional)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Bengaluru, India or Seattle, USA"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Recycle className="w-4 h-4" />}
              <span>{loading ? 'Preparing Guidance...' : 'Get Disposal Plan'}</span>
            </button>
          </form>

          {guidance && (
            <div className="space-y-5">
              <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
                  Responsible End-of-Life Summary
                </h2>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {guidance.disposalSummary}
                </p>
              </div>

              {guidance.hazardousMaterials.length > 0 && (
                <div className="p-5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Hazardous Components (Do Not Place in Household Trash)</span>
                  </h3>
                  <ul className="mt-2 space-y-1 text-sm text-amber-950 dark:text-amber-200 list-disc pl-5">
                    {guidance.hazardousMaterials.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h3 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Data Wipe &amp; Preparation Steps</span>
                  </h3>
                  <ol className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5">
                    {guidance.dataWipeAndPrepSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                  <h3 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
                    <Recycle className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>E-Waste Recycling Instructions</span>
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {guidance.recyclingInstructions.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
                    <HeartHandshake className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Donation &amp; Refurbishment Pathways</span>
                  </h3>
                  <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {guidance.donationAndReuseOptions.map((opt, i) => (
                      <li key={i}>{opt}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-[#0B172A] dark:text-white">
                    Authorized Recycling Centres &amp; Certification Programs
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {guidance.authorizedCenterGuidance}
                  </p>
                  <p className="mt-3 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-teal-600 dark:text-teal-400" />
                    <span>{guidance.locationDataDisclaimer}</span>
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
