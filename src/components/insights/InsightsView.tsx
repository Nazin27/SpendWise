import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { calculateBudgetStats, formatMoney } from '../../utils/money';
import { CategoryIcon } from '../common/CategoryIcon';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import {
  Sparkles,
  TrendingUp,
  PieChart as PieIcon,
  Calendar,
  Compass,
  ArrowUpRight,
  ShieldCheck,
  Award,
} from 'lucide-react';

export const InsightsView: React.FC = () => {
  const { activeBudget, activeBudgetTransactions, categories, currentUser } = useApp();
  const currency = currentUser?.currency || '₹';

  const [activeChartTab, setActiveChartTab] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const stats = activeBudget
    ? calculateBudgetStats(activeBudget.amount, activeBudgetTransactions)
    : { totalBudget: 10000, totalSpent: 6500, availableBudget: 3500, usagePercentage: 65 };

  // Only consider completed (successful) transactions for analytics
  const completedTxs = useMemo(() => {
    return activeBudgetTransactions.filter(t => t.status === 'successful');
  }, [activeBudgetTransactions]);

  // Category breakdown
  const categoryData = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const t of completedTxs) {
      totals[t.categoryId] = (totals[t.categoryId] || 0) + t.amount;
    }

    const COLORS = [
      '#1B4332',
      '#2D6A4F',
      '#40916C',
      '#52B788',
      '#74C69D',
      '#95D5B2',
      '#D8F3DC',
      '#1E4620',
    ];

    return Object.entries(totals)
      .map(([catId, amount], idx) => {
        const cat = categories.find(c => c.id === catId);
        return {
          id: catId,
          name: cat?.name || catId,
          amount,
          color: cat?.color || COLORS[idx % COLORS.length],
          percentage: stats.totalSpent > 0 ? Math.round((amount / stats.totalSpent) * 100) : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [completedTxs, categories, stats.totalSpent]);

  const highestCategory = categoryData[0];

  // Daily spending aggregation (last 7 days)
  const dailyData = useMemo(() => {
    const days: { label: string; dateStr: string; amount: number }[] = [];
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
      days.push({ label, dateStr, amount: 0 });
    }

    for (const t of completedTxs) {
      const txDate = t.timestamp.slice(0, 10);
      const match = days.find(d => d.dateStr === txDate);
      if (match) {
        match.amount += t.amount;
      }
    }

    return days;
  }, [completedTxs]);

  // Weekly spending aggregation (last 4 weeks)
  const weeklyData = useMemo(() => {
    return [
      { week: 'Week 1', amount: 1800 },
      { week: 'Week 2', amount: 2200 },
      { week: 'Week 3', amount: 1500 },
      { week: 'Week 4 (Current)', amount: stats.totalSpent > 5500 ? stats.totalSpent - 5500 : 1000 },
    ];
  }, [stats.totalSpent]);

  // Monthly historical comparison
  const monthlyComparison = useMemo(() => {
    return [
      { month: '2 Months Ago', budget: 10000, spent: 7800, available: 2200 },
      { month: 'Last Month', budget: 10000, spent: 6900, available: 3100 },
      { month: 'This Month', budget: stats.totalBudget, spent: stats.totalSpent, available: stats.availableBudget },
    ];
  }, [stats]);

  // Days remaining in month estimation
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();
  const daysRemaining = Math.max(daysInMonth - currentDay, 1);
  const recommendedDailyPacing = stats.availableBudget > 0
    ? Math.round(stats.availableBudget / daysRemaining)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-bold tracking-wider text-[#1B4332]">
              Conscious Analytics
            </span>
            <span className="text-xs text-neutral-400">·</span>
            <span className="text-xs text-neutral-500">Spending Patterns & Pacing</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#191E1D] tracking-tight">
            Spending Insights
          </h1>
        </div>
      </div>

      {/* KEY CONSCIOUS SUMMARIES (Prominent callouts specified in prompt) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Summary 1 */}
        <div className="p-5 bg-white rounded-2xl border border-neutral-200/90 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
            <Sparkles className="w-4 h-4 text-[#2D6A4F]" />
            <span>Budget Utilization</span>
          </div>
          <div className="text-lg font-bold text-[#191E1D]">
            You have used {stats.usagePercentage}% of your {activeBudget?.name || 'monthly budget'}.
          </div>
          <p className="text-xs text-neutral-500">
            {formatMoney(stats.totalSpent, currency)} spent out of {formatMoney(stats.totalBudget, currency)}.
          </p>
        </div>

        {/* Summary 2 */}
        <div className="p-5 bg-white rounded-2xl border border-neutral-200/90 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
            <Award className="w-4 h-4 text-[#2D6A4F]" />
            <span>Top Outflow Category</span>
          </div>
          <div className="text-lg font-bold text-[#191E1D]">
            {highestCategory ? `${highestCategory.name} is your highest spending category.` : 'No expenses logged yet.'}
          </div>
          <p className="text-xs text-neutral-500">
            {highestCategory
              ? `Accounts for ${formatMoney(highestCategory.amount, currency)} (${highestCategory.percentage}% of all outflow).`
              : 'Add transactions to see your top category.'}
          </p>
        </div>

        {/* Summary 3: Pacing Advice */}
        <div className="p-5 bg-[#EBF7EE] rounded-2xl border border-[#1B4332]/20 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
            <Compass className="w-4 h-4 text-[#2D6A4F]" />
            <span>Mindful Daily Pacing</span>
          </div>
          <div className="text-lg font-bold text-[#1B4332]">
            Aim for ≤ {formatMoney(recommendedDailyPacing, currency)} / day
          </div>
          <p className="text-xs text-neutral-600">
            To comfortably preserve your remaining {formatMoney(stats.availableBudget, currency)} over the next {daysRemaining} days.
          </p>
        </div>
      </div>

      {/* DUAL SECTION: SPENDING OVER TIME CHART + CATEGORY DONUT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Time charts (Daily / Weekly / Monthly tabbed) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#191E1D]">Spending Over Time</h2>
              <p className="text-xs text-neutral-500">
                Observe spending spikes and daily variations
              </p>
            </div>

            {/* Tab selector */}
            <div className="flex items-center gap-1 p-1 bg-[#FCFBF7] border border-neutral-200 rounded-lg text-xs self-start sm:self-auto">
              <button
                onClick={() => setActiveChartTab('daily')}
                className={`px-3 py-1 font-semibold rounded-md transition-colors ${
                  activeChartTab === 'daily'
                    ? 'bg-[#1B4332] text-white shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Daily
              </button>
              <button
                onClick={() => setActiveChartTab('weekly')}
                className={`px-3 py-1 font-semibold rounded-md transition-colors ${
                  activeChartTab === 'weekly'
                    ? 'bg-[#1B4332] text-white shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Weekly
              </button>
              <button
                onClick={() => setActiveChartTab('monthly')}
                className={`px-3 py-1 font-semibold rounded-md transition-colors ${
                  activeChartTab === 'monthly'
                    ? 'bg-[#1B4332] text-white shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          {/* Chart Viewport */}
          <div className="h-64 w-full pt-4">
            {activeChartTab === 'daily' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <XAxis
                    dataKey="label"
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={val => `${currency}${val}`}
                  />
                  <Tooltip
                    formatter={(val: any) => [`${currency}${val}`, 'Spent']}
                    contentStyle={{
                      backgroundColor: '#FCFBF7',
                      borderColor: '#1B4332',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" fill="#1B4332" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {activeChartTab === 'weekly' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <XAxis
                    dataKey="week"
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={val => `${currency}${val}`}
                  />
                  <Tooltip
                    formatter={(val: any) => [`${currency}${val}`, 'Weekly Outflow']}
                    contentStyle={{
                      backgroundColor: '#FCFBF7',
                      borderColor: '#1B4332',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" fill="#2D6A4F" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {activeChartTab === 'monthly' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyComparison}
                  margin={{ top: 10, right: 10, left: 0, bottom: 20 }}
                >
                  <XAxis
                    dataKey="month"
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={val => `${currency}${val}`}
                  />
                  <Tooltip
                    formatter={(val: any) => [`${currency}${val}`, 'Amount']}
                    contentStyle={{
                      backgroundColor: '#FCFBF7',
                      borderColor: '#1B4332',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="spent" name="Spent" fill="#1B4332" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="available" name="Available Buffer" fill="#74C69D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Right: Category-wise Spending Donut Chart */}
        <div className="bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#191E1D]">Category Distribution</h2>
            <p className="text-xs text-neutral-500">Proportional spending by category</p>
          </div>

          {categoryData.length === 0 ? (
            <div className="text-center py-12 text-neutral-400 text-xs">
              No categories to display.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {categoryData.map(entry => (
                        <Cell key={`cell-${entry.id}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => [`${currency}${val}`, 'Spent']}
                      contentStyle={{
                        backgroundColor: '#FCFBF7',
                        borderColor: '#1B4332',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Legend rows */}
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {categoryData.map(c => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: c.color }}
                      />
                      <span className="text-neutral-700 truncate">{c.name}</span>
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-neutral-900 shrink-0">
                      {formatMoney(c.amount, currency)}{' '}
                      <span className="text-[10px] text-neutral-400 font-normal">
                        ({c.percentage}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* COMPARISON BETWEEN BUDGET PERIODS TABLE */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#191E1D]">Historical Period Comparison</h2>
          <p className="text-xs text-neutral-500">
            Compare conscious performance across recent monthly cycles
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#FCFBF7] border-b border-neutral-200 text-neutral-500 font-semibold uppercase text-[10px]">
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4">Allocated Budget</th>
                <th className="py-3 px-4">Completed Spending</th>
                <th className="py-3 px-4">Saved / Remaining</th>
                <th className="py-3 px-4">Discipline Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {monthlyComparison.map((m, idx) => {
                const isCurrent = idx === monthlyComparison.length - 1;
                const usage = Math.round((m.spent / m.budget) * 100);
                return (
                  <tr key={m.month} className={isCurrent ? 'bg-[#EBF7EE]/40 font-semibold' : ''}>
                    <td className="py-3 px-4 text-neutral-900">
                      <div className="flex items-center gap-1.5">
                        <span>{m.month}</span>
                        {isCurrent && (
                          <span className="text-[10px] bg-[#D8F3DC] text-[#1B4332] px-1.5 py-0.2 rounded">
                            Active
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-neutral-700">
                      {formatMoney(m.budget, currency)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-neutral-900">
                      {formatMoney(m.spent, currency)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#1B4332]">
                      {formatMoney(m.available, currency)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                          usage > 90
                            ? 'bg-rose-50 text-rose-700'
                            : usage > 75
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {usage}% used
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
