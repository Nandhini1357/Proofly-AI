import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Database,
  FileScan,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../lib/api.ts';
import { formatCurrency } from '../../lib/warranty.ts';
import type { AppSection, DashboardSummary, UserProfile } from '../../types/proofly.ts';
import { useToast } from '../Toast.tsx';

interface DashboardViewProps {
  user: UserProfile;
  summary: DashboardSummary | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNavigate: (section: AppSection, productId?: number) => void;
}

export function DashboardView({
  user,
  summary,
  loading,
  onRefresh,
  onNavigate,
}: DashboardViewProps) {
  const { toast } = useToast();
  const [seeding, setSeeding] = useState(false);
  const [insightLoading, setInsightLoading] = useState(false);
  const [quickInsights, setQuickInsights] = useState<{
    portfolioSummary: string;
    insights: {
      title: string;
      summary: string;
      severity: 'urgent' | 'recommended' | 'info';
      productId: number | null;
      productName: string | null;
      suggestedAction: string;
    }[];
  } | null>(null);

  const handleLoadDemo = async () => {
    setSeeding(true);
    try {
      const res = await api.seedDemo();
      await onRefresh();
      toast(
        res.seeded
          ? 'Loaded 5 clearly labeled demonstration products, repairs, and services.'
          : res.message || 'Demo data is already present.',
        'success',
      );
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to load demo data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleClearDemo = async () => {
    setSeeding(true);
    try {
      const res = await api.clearDemo();
      await onRefresh();
      setQuickInsights(null);
      toast(`Removed ${res.removed} demonstration product(s).`, 'info');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to clear demo data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleGenerateInsights = async () => {
    setInsightLoading(true);
    try {
      const data = await api.getSmartInsights();
      setQuickInsights(data);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not load AI insights.', 'error');
    } finally {
      setInsightLoading(false);
    }
  };

  if (loading && !summary) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800" />
          <div className="h-80 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800" />
        </div>
      </div>
    );
  }

  const stats = summary?.stats;
  const reminders = summary?.reminders ?? [];
  const upcomingMaintenance = summary?.upcomingMaintenance ?? [];
  const activities = summary?.recentActivities ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
            Welcome back, {user.displayName.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Overview of your registered products, warranty coverage, expenses, and scheduled care.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('scan-invoice')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileScan className="w-4 h-4" />
            <span>Scan Invoice</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2D] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-[#0B172A] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Demo Data Banner */}
      {stats && stats.totalProducts === 0 && (
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
              Your product vault is empty
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Upload your first invoice using the AI Scanner, add a product manually, or load a
              clearly labeled demonstration portfolio of 5 realistic items to explore warranties,
              charts, and AI tools immediately.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Database className="w-4 h-4" />
            <span>{seeding ? 'Loading Demo...' : 'Load Demonstration Data'}</span>
          </button>
        </div>
      )}

      {stats?.hasDemoData && (
        <div className="px-4 py-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-amber-900 dark:text-amber-200">
            <strong>Demonstration Data Loaded:</strong> Sample items are marked as Demo so you can
            test charts, warranty alerts, and AI workflows. You can remove them anytime.
          </span>
          <button
            type="button"
            disabled={seeding}
            onClick={handleClearDemo}
            className="inline-flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{seeding ? 'Removing...' : 'Clear Demo Data'}</span>
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Registered Products
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {stats?.totalProducts ?? 0}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Est. asset value {formatCurrency(stats?.estimatedTotalAssetValue ?? 0, user.currency)}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Warranty Coverage
          </p>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {stats?.activeWarranties ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">active</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="font-mono text-lg font-medium text-rose-600 dark:text-rose-400 tabular-nums">
              {stats?.expiredWarranties ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">expired</span>
          </div>
          <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-400 tabular-nums">
            {stats?.expiringSoonCount ?? 0} expiring within 30 days
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Purchase Spend
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {formatCurrency(stats?.totalPurchaseExpenses ?? 0, user.currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Warranty claim savings: {formatCurrency(stats?.potentialWarrantySavings ?? 0, user.currency)}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Repair &amp; Service Spend
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {formatCurrency(
              (stats?.totalRepairExpenses ?? 0) + (stats?.totalMaintenanceExpenses ?? 0),
              user.currency,
            )}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Repairs {formatCurrency(stats?.totalRepairExpenses ?? 0, user.currency)} ·{' '}
            {stats?.upcomingMaintenanceCount ?? 0} upcoming services
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
                Monthly Purchase &amp; Service Expenses
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chronological spend grouped by invoice and service date
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Full Analytics
            </button>
          </div>
          {summary && summary.charts.monthlyExpenses.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.charts.monthlyExpenses}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value), user.currency)}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="purchaseAmount"
                    name="Purchases"
                    fill="#0B172A"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="serviceAmount"
                    name="Repairs & Service"
                    fill="#0D9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Add products with purchase dates to chart monthly spending.
            </div>
          )}
        </div>

        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            Warranty Status Mix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Live coverage breakdown across registered assets
          </p>
          {summary && summary.stats.totalProducts > 0 ? (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.charts.warrantyDistribution.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={70}
                      paddingAngle={2}
                    >
                      {summary.charts.warrantyDistribution
                        .filter((d) => d.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {summary.charts.warrantyDistribution.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-medium text-[#0B172A] dark:text-white tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No warranty records yet.
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Expirations, Maintenance & Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
              Upcoming Warranty Expirations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('warranty-tracker')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Tracker
            </button>
          </div>
          {reminders.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              No warranties expiring within the next 30 days.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {reminders.map((rem) => (
                <li key={rem.productId} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('product-detail', rem.productId)}
                    className="w-full text-left group flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0B172A] dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400">
                        {rem.brand} {rem.productName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Expires {rem.expiryDate} · {rem.reminderTier}-day alert
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap tabular-nums">
                      {rem.daysRemaining}d left
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
              Upcoming Maintenance
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('maintenance')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Schedule
            </button>
          </div>
          {upcomingMaintenance.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              No pending maintenance tasks scheduled.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingMaintenance.slice(0, 5).map((m) => (
                <li key={m.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[#0B172A] dark:text-white">
                        {m.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {m.productBrand} {m.productName}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono whitespace-nowrap tabular-nums ${
                        m.isOverdue
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {m.scheduledDate}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white mb-4">
            Recent Activity
          </h2>
          {activities.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              Actions like adding products, uploading invoices, and completing services appear here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {activities.slice(0, 6).map((act) => (
                <li key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm text-[#0B172A] dark:text-slate-100">{act.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {act.details ? `${act.details} · ` : ''}
                    {new Date(act.createdAt).toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* AI Maintenance & Lifecycle Insights Panel */}
      <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>AI Portfolio Maintenance &amp; Warranty Insights</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Generated directly from your stored products, warranty dates, and service history via
              Gemini AI.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={insightLoading || (stats?.totalProducts ?? 0) === 0}
              onClick={handleGenerateInsights}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${insightLoading ? 'animate-spin' : ''}`} />
              <span>{insightLoading ? 'Analyzing Portfolio...' : 'Generate AI Insights'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai-insights')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>Open Insights Page</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {quickInsights && (
          <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {quickInsights.portfolioSummary}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {quickInsights.insights.slice(0, 4).map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-lg bg-[#F8FAFC] dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="flex items-start gap-2.5">
                    {item.severity === 'urgent' ? (
                      <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    ) : item.severity === 'recommended' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#0B172A] dark:text-white">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.summary}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="text-teal-700 dark:text-teal-400 font-medium">
                          {item.suggestedAction}
                        </span>
                        {item.productId && (
                          <button
                            type="button"
                            onClick={() => onNavigate('product-detail', item.productId!)}
                            className="text-slate-600 dark:text-slate-300 hover:text-teal-600 underline shrink-0 cursor-pointer"
                          >
                            View Product
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
