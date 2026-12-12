import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  Mail,
  Sparkles,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { AppSection, ProductRecord } from '../../types/proofly.ts';
import { WarrantyIndicator } from '../WarrantyIndicator.tsx';
import { useToast } from '../Toast.tsx';

interface WarrantyTrackerViewProps {
  products: ProductRecord[];
  initialProductId?: number;
  onNavigate: (section: AppSection, productId?: number) => void;
}

export function WarrantyTrackerView({
  products,
  initialProductId,
  onNavigate,
}: WarrantyTrackerViewProps) {
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // AI Warranty Claim Generator state
  const [claimProductId, setClaimProductId] = useState<number>(
    initialProductId || products[0]?.id || 0,
  );
  const [claimIssue, setClaimIssue] = useState('');
  const [requestedResolution, setRequestedResolution] = useState(
    'Authorized warranty repair or replacement',
  );
  const [generatingClaim, setGeneratingClaim] = useState(false);
  const [claimSubject, setClaimSubject] = useState('');
  const [claimBody, setClaimBody] = useState('');
  const [attachmentsChecklist, setAttachmentsChecklist] = useState<string[]>([]);
  const [missingWarnings, setMissingWarnings] = useState<string[]>([]);
  const [claimReady, setClaimReady] = useState(false);

  const counts = useMemo(() => {
    const c = { active: 0, expiring_soon: 0, expired: 0, unknown: 0 };
    for (const p of products) {
      c[p.warranty.status]++;
    }
    return c;
  }, [products]);

  const notifications = useMemo(() => {
    return products
      .filter((p) => p.warranty.reminderTier !== null && p.warranty.daysRemaining !== null)
      .sort((a, b) => (a.warranty.daysRemaining ?? 999) - (b.warranty.daysRemaining ?? 999));
  }, [products]);

  const filtered = useMemo(() => {
    return products
      .filter((p) => (statusFilter === 'all' ? true : p.warranty.status === statusFilter))
      .sort((a, b) => (a.warranty.daysRemaining ?? 999999) - (b.warranty.daysRemaining ?? 999999));
  }, [products, statusFilter]);

  // Calendar matrix for current month
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { day: number | null; iso: string | null; items: ProductRecord[] }[] = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, iso: null, items: [] });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const items = products.filter((p) => p.warranty.expiryDate === iso);
      cells.push({ day, iso, items });
    }
    return cells;
  }, [calendarMonth, products]);

  const handleGenerateClaim = async (e: FormEvent) => {
    e.preventDefault();
    const targetId = claimProductId || products[0]?.id;
    if (!targetId) {
      toast('Please select a registered product first.', 'error');
      return;
    }
    setGeneratingClaim(true);
    try {
      const { draft } = await api.generateWarrantyClaim({
        productId: targetId,
        issueDescription: claimIssue,
        requestedResolution,
      });
      setClaimSubject(draft.subject);
      setClaimBody(draft.body);
      setAttachmentsChecklist(draft.attachmentsChecklist);
      setMissingWarnings(draft.missingInfoWarnings);
      setClaimReady(true);
      toast('Warranty claim email drafted. Review and edit before sending.', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to generate warranty claim.', 'error');
    } finally {
      setGeneratingClaim(false);
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${claimSubject}\n\n${claimBody}`);
      toast('Claim email copied to clipboard.', 'success');
    } catch {
      toast('Could not copy automatically. Please select and copy the text.', 'error');
    }
  };

  const handleDownloadEmail = () => {
    const content = `Subject: ${claimSubject}\n\n${claimBody}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proofly-warranty-claim-${claimProductId || 'draft'}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          Smart Warranty Tracker &amp; Claim Generator
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Automatic expiry calculation, 30/15/7/1-day reminder alerts, warranty calendar, and AI
          warranty claim drafting.
        </p>
      </div>

      {/* Status Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            statusFilter === 'active'
              ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/25'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2D]'
          }`}
        >
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Active Warranty
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {counts.active}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === 'expiring_soon' ? 'all' : 'expiring_soon')
          }
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            statusFilter === 'expiring_soon'
              ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/25'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2D]'
          }`}
        >
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
            Expiring Soon (&le;30d)
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {counts.expiring_soon}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'expired' ? 'all' : 'expired')}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            statusFilter === 'expired'
              ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/25'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2D]'
          }`}
        >
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">Expired Warranty</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {counts.expired}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'unknown' ? 'all' : 'unknown')}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            statusFilter === 'unknown'
              ? 'border-slate-500 bg-slate-100 dark:bg-slate-800/60'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2D]'
          }`}
        >
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Unknown Warranty</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {counts.unknown}
          </p>
        </button>
      </div>

      {/* Notification Centre & Warranty Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Notification Centre */}
        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
              Notification Centre (30 / 15 / 7 / 1-Day Alerts)
            </h2>
          </div>

          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              All clear — no warranties fall inside the 30-day alert window right now.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.map((p) => (
                <li key={p.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => onNavigate('product-detail', p.id)}
                        className="text-sm font-semibold text-[#0B172A] dark:text-white hover:text-teal-700 dark:hover:text-teal-400 text-left cursor-pointer"
                      >
                        {p.brand} {p.name}
                      </button>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {p.warranty.reminderTier}-day alert · Expires {p.warranty.expiryDate}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap tabular-nums">
                      {p.warranty.daysRemaining}d left
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Warranty Calendar */}
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
                Warranty Expiry Calendar
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1),
                  )
                }
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-[#0B172A] dark:text-white min-w-28 text-center">
                {calendarMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1),
                  )
                }
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => (
              <div
                key={idx}
                className={`min-h-14 p-1.5 rounded-lg border text-xs ${
                  cell.day
                    ? cell.items.length > 0
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/30'
                      : 'border-slate-100 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/40'
                    : 'border-transparent'
                }`}
              >
                {cell.day && (
                  <>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {cell.day}
                    </span>
                    {cell.items.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => onNavigate('product-detail', prod.id)}
                        className="mt-1 block w-full text-left truncate text-[10px] font-semibold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
                        title={`${prod.brand} ${prod.name} expires ${cell.iso}`}
                      >
                        {prod.name}
                      </button>
                    ))}
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Product Warranty Ledger Table */}
      <div className="rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            Warranty Coverage Register ({filtered.length})
          </h2>
          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Show All
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">Purchase Date</th>
                <th className="py-3 px-4 font-medium">Expiry Date</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-6">
                    <p className="font-medium text-[#0B172A] dark:text-white">
                      {p.brand} {p.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {p.invoiceNumber || 'No invoice #'}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {p.purchaseDate || '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {p.warranty.expiryDate || 'Unknown'}
                  </td>
                  <td className="py-3.5 px-4">
                    <WarrantyIndicator warranty={p.warranty} />
                  </td>
                  <td className="py-3.5 px-6 text-right">
                    <button
                      type="button"
                      onClick={() => onNavigate('product-detail', p.id)}
                      className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Passport
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Warranty Claim Email Generator */}
      <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>AI Warranty Claim Email Generator</span>
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Draft a formal claim email populated with your stored product and invoice details.
            Proofly never sends emails automatically—edit, copy, or download when ready.
          </p>
        </div>

        <form onSubmit={handleGenerateClaim} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Select Product *
            </label>
            <select
              value={claimProductId || products[0]?.id || ''}
              onChange={(e) => setClaimProductId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} {p.name} ({p.warranty.label})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Requested Resolution
            </label>
            <input
              type="text"
              value={requestedResolution}
              onChange={(e) => setRequestedResolution(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Describe the Product Issue *
            </label>
            <textarea
              rows={3}
              required
              minLength={8}
              value={claimIssue}
              onChange={(e) => setClaimIssue(e.target.value)}
              placeholder="e.g., Left Thunderbolt port stopped delivering power intermittently starting last week despite using the original adapter."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={generatingClaim || products.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {generatingClaim ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{generatingClaim ? 'Drafting Email...' : 'Generate Claim Email'}</span>
            </button>
          </div>
        </form>

        {claimReady && (
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
            {missingWarnings.length > 0 && (
              <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Complete before sending: </span>
                  {missingWarnings.join(' · ')}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email Subject (Editable)
              </label>
              <input
                type="text"
                value={claimSubject}
                onChange={(e) => setClaimSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm font-medium text-[#0B172A] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email Body (Editable)
              </label>
              <textarea
                rows={10}
                value={claimBody}
                onChange={(e) => setClaimBody(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white leading-relaxed"
              />
            </div>

            {attachmentsChecklist.length > 0 && (
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-[#0B172A] dark:text-white">
                  Recommended attachments:{' '}
                </span>
                {attachmentsChecklist.join(' · ')}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Email</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadEmail}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[#0B172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .txt</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
