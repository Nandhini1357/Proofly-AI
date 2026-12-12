import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../lib/warranty.ts';
import type { DashboardSummary, UserProfile } from '../../types/proofly.ts';

interface AnalyticsViewProps {
  user: UserProfile;
  summary: DashboardSummary | null;
}

const CATEGORY_COLORS = ['#0B172A', '#0D9488', '#2563EB', '#D97706', '#64748B'];

export function AnalyticsView({ user, summary }: AnalyticsViewProps) {
  const stats = summary?.stats;
  const charts = summary?.charts;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          Analytics &amp; Financial Reports
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Track purchase trends, category budgets, warranty protection, repair expenses, and
          estimated portfolio depreciation.
        </p>
      </div>

      {/* Top Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Purchase Spend</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {formatCurrency(stats?.totalPurchaseExpenses ?? 0, user.currency)}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Estimated Asset Value (Modeled)
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
            {formatCurrency(stats?.estimatedTotalAssetValue ?? 0, user.currency)}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Repair &amp; Maintenance Spend
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
            {formatCurrency(
              (stats?.totalRepairExpenses ?? 0) + (stats?.totalMaintenanceExpenses ?? 0),
              user.currency,
            )}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Est. Savings from Warranty Claims
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatCurrency(stats?.potentialWarrantySavings ?? 0, user.currency)}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Purchases & Service Spend */}
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            Monthly Purchase vs. Service Expenses
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Purchases compared against repair and completed maintenance spending
          </p>
          {charts && charts.monthlyExpenses.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.monthlyExpenses}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v), user.currency)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="purchaseAmount"
                    name="Purchases"
                    fill="#0B172A"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="serviceAmount"
                    name="Repair & Maintenance"
                    fill="#0D9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No monthly expense records available yet.
            </div>
          )}
        </div>

        {/* Category-wise Spending */}
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            Category-Wise Spending
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Purchase value distributed across product categories
          </p>
          {charts && charts.categorySpending.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.categorySpending}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={88}
                    label={({ name }) => name}
                  >
                    {charts.categorySpending.map((entry, idx) => (
                      <Cell
                        key={entry.category}
                        fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(Number(v), user.currency)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No category spending data available yet.
            </div>
          )}
        </div>

        {/* Product Depreciation Line Chart */}
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            Product Depreciation Comparison
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Original purchase price vs. modeled depreciated value per item
          </p>
          {charts && charts.depreciationBreakdown.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.depreciationBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v), user.currency)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="purchasePrice"
                    name="Purchase Price"
                    stroke="#0B172A"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="estimatedValue"
                    name="Estimated Value"
                    stroke="#0D9488"
                    strokeWidth={2.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Register products to compare asset depreciation.
            </div>
          )}
        </div>

        {/* Warranty Distribution */}
        <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
            Warranty Coverage Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Active, expiring soon, expired, and unknown warranty counts
          </p>
          {charts && (stats?.totalProducts ?? 0) > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.warrantyDistribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Products" radius={[0, 4, 4, 0]}>
                    {charts.warrantyDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No warranty records to display.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
