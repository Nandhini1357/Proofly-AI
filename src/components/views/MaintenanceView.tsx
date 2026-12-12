import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatCurrency } from '../../lib/warranty.ts';
import type { MaintenanceRecord, ProductRecord, UserProfile } from '../../types/proofly.ts';
import { useToast } from '../Toast.tsx';

interface MaintenanceViewProps {
  user: UserProfile;
  products: ProductRecord[];
  onRefreshDashboard: () => Promise<void>;
}

export function MaintenanceView({
  user,
  products,
  onRefreshDashboard,
}: MaintenanceViewProps) {
  const { toast } = useToast();
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Add service form
  const [productId, setProductId] = useState<number>(products[0]?.id || 0);
  const [title, setTitle] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [cost, setCost] = useState('0');
  const [reminderDays, setReminderDays] = useState('7');
  const [serviceProvider, setServiceProvider] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // AI suggestions
  const [aiProductId, setAiProductId] = useState<number>(products[0]?.id || 0);
  const [aiLoading, setAiLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<
    {
      title: string;
      recommendedInterval: string;
      suggestedDaysFromNow: number;
      priority: 'high' | 'medium' | 'low';
      estimatedCostNote: string;
      rationale: string;
    }[]
  >([]);

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const loadMaintenance = async () => {
    setLoading(true);
    try {
      const { maintenance } = await api.listMaintenance();
      setRecords(maintenance);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to load maintenance schedules.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMaintenance();
  }, []);

  useEffect(() => {
    if (!productId && products[0]) setProductId(products[0].id);
    if (!aiProductId && products[0]) setAiProductId(products[0].id);
  }, [products]);

  const handleSchedule = async (e: FormEvent) => {
    e.preventDefault();
    const targetId = productId || products[0]?.id;
    if (!targetId) return;
    setSaving(true);
    try {
      await api.createMaintenance({
        productId: targetId,
        title,
        scheduledDate,
        cost: Number(cost) || 0,
        reminderDaysBefore: Number(reminderDays) || 7,
        serviceProvider,
        description,
      });
      setTitle('');
      setCost('0');
      setServiceProvider('');
      setDescription('');
      toast('Maintenance service scheduled.', 'success');
      await loadMaintenance();
      await onRefreshDashboard();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not schedule maintenance.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (rec: MaintenanceRecord) => {
    try {
      await api.updateMaintenance(rec.id, {
        status: 'completed',
        completedDate: new Date().toISOString().slice(0, 10),
      });
      toast(`Marked "${rec.title}" as completed.`, 'success');
      await loadMaintenance();
      await onRefreshDashboard();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to update service.', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteMaintenance(id);
      toast('Maintenance entry deleted.', 'info');
      await loadMaintenance();
      await onRefreshDashboard();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not delete schedule.', 'error');
    }
  };

  const handleFetchAiSuggestions = async () => {
    const target = aiProductId || products[0]?.id;
    if (!target) return;
    setAiLoading(true);
    try {
      const res = await api.getMaintenanceSuggestions(target);
      setSuggestions(res.suggestions);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not get AI suggestions.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAdoptSuggestion = async (s: (typeof suggestions)[number]) => {
    const target = aiProductId || products[0]?.id;
    if (!target) return;
    const due = new Date();
    due.setDate(due.getDate() + Math.max(1, s.suggestedDaysFromNow || 30));
    try {
      await api.createMaintenance({
        productId: target,
        title: s.title,
        description: `${s.rationale} (Recommended interval: ${s.recommendedInterval})`,
        scheduledDate: due.toISOString().slice(0, 10),
        cost: 0,
        reminderDaysBefore: 7,
      });
      toast(`Scheduled "${s.title}" for ${due.toISOString().slice(0, 10)}.`, 'success');
      await loadMaintenance();
      await onRefreshDashboard();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not schedule suggested task.', 'error');
    }
  };

  const calendarCells = useMemo(() => {
    const y = calMonth.getFullYear();
    const m = calMonth.getMonth();
    const first = new Date(y, m, 1).getDay();
    const count = new Date(y, m + 1, 0).getDate();
    const out: { day: number | null; items: MaintenanceRecord[] }[] = [];
    for (let i = 0; i < first; i++) out.push({ day: null, items: [] });
    for (let d = 1; d <= count; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      out.push({ day: d, items: records.filter((r) => r.scheduledDate === iso) });
    }
    return out;
  }, [calMonth, records]);

  const totalCompletedSpend = records
    .filter((r) => r.status === 'completed')
    .reduce((sum, r) => sum + (Number(r.cost) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
            Maintenance Management
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Schedule preventive services, track completed maintenance expenses, and receive AI care
            suggestions.
          </p>
        </div>
        <div className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
          Completed maintenance spend:{' '}
          <span className="font-mono font-semibold text-[#0B172A] dark:text-white">
            {formatCurrency(totalCompletedSpend, user.currency)}
          </span>
        </div>
      </div>

      {/* Form + Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSchedule}
          className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-3.5"
        >
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Schedule New Service</span>
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Product *
            </label>
            <select
              value={productId || products[0]?.id || ''}
              onChange={(e) => setProductId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Service Title *
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Replace HEPA filter & clean vents"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Scheduled Date *
              </label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Est. Cost ({user.currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Remind Before (Days)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-[#0B172A] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Service Provider
              </label>
              <input
                type="text"
                value={serviceProvider}
                onChange={(e) => setServiceProvider(e.target.value)}
                placeholder="Authorized center or DIY"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving || products.length === 0}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Scheduling...' : 'Add Maintenance Schedule'}
          </button>
        </form>

        {/* Maintenance Calendar */}
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Service Calendar</span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold min-w-28 text-center">
                {calMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
              </span>
              <button
                type="button"
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 mb-1.5">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => (
              <div
                key={idx}
                className={`min-h-14 p-1.5 rounded-lg border text-xs ${
                  cell.day
                    ? cell.items.length > 0
                      ? 'border-teal-400 dark:border-teal-700 bg-teal-50/50 dark:bg-teal-950/30'
                      : 'border-slate-100 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/40'
                    : 'border-transparent'
                }`}
              >
                {cell.day && (
                  <>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {cell.day}
                    </span>
                    {cell.items.map((item) => (
                      <p
                        key={item.id}
                        className="mt-1 truncate text-[10px] font-semibold text-teal-800 dark:text-teal-300"
                        title={`${item.title} (${item.productName})`}
                      >
                        {item.title}
                      </p>
                    ))}
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Maintenance Suggestions */}
      <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>AI Preventive Maintenance Suggestions</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Generate tailored service checklists for any product and schedule them with one click.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={aiProductId || products[0]?.id || ''}
              onChange={(e) => setAiProductId(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#0B172A] dark:text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={aiLoading || products.length === 0}
              onClick={handleFetchAiSuggestions}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{aiLoading ? 'Generating...' : 'Suggest Care Tasks'}</span>
            </button>
          </div>
        </div>

        {suggestions.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {suggestions.map((s, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {s.recommendedInterval} · Priority: {s.priority} · {s.estimatedCostNote}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#0B172A] dark:text-white">
                    {s.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {s.rationale}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdoptSuggestion(s)}
                  className="self-start text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  + Add to Maintenance Calendar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Maintenance Records List */}
      <div className="rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            All Maintenance Records ({records.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading maintenance records...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No maintenance tasks scheduled yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6 font-medium">Service</th>
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Scheduled</th>
                  <th className="py-3 px-4 font-medium">Cost</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-6">
                      <p className="font-medium text-[#0B172A] dark:text-white">{rec.title}</p>
                      {rec.serviceProvider && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {rec.serviceProvider}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {rec.productBrand} {rec.productName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {rec.scheduledDate}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#0B172A] dark:text-white">
                      {formatCurrency(rec.cost, user.currency)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      {rec.status === 'completed' ? (
                        <span className="text-emerald-700 dark:text-emerald-400">Completed</span>
                      ) : rec.isOverdue ? (
                        <span className="text-rose-600 dark:text-rose-400">Overdue</span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">Scheduled</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="inline-flex items-center gap-2">
                        {rec.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleComplete(rec)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Complete</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(rec.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                          aria-label={`Delete ${rec.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
