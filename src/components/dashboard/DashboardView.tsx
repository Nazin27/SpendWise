import React from 'react';
import { useApp } from '../../context/AppContext';
import { calculateBudgetStats, formatMoney } from '../../utils/money';
import { CategoryIcon } from '../common/CategoryIcon';
import {
  Wallet,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  Clock,
  Sparkles,
  ChevronRight,
  PlusCircle,
  History,
  Layers,
  Calendar,
  CheckCircle2,
  XCircle,
  RotateCcw,
  QrCode,
} from 'lucide-react';
import { BudgetPeriodType, TransactionStatus } from '../../types';

interface DashboardViewProps {
  onNavigate: (view: string, payload?: any) => void;
  onOpenScenarioModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenScenarioModal,
}) => {
  const {
    activeBudget,
    activeBudgetTransactions,
    categories,
    currentUser,
    selectedPeriod,
    setSelectedPeriod,
    triggeredAlerts,
    markAlertAsRead,
    activeScenarioNote,
  } = useApp();

  const currency = currentUser?.currency || '₹';

  const stats = activeBudget
    ? calculateBudgetStats(activeBudget.amount, activeBudgetTransactions)
    : {
        totalBudget: 10000,
        totalSpent: 6500,
        availableBudget: 3500,
        usagePercentage: 65,
        pendingSpent: 0,
        refundedTotal: 0,
        isOverBudget: false,
        overBudgetAmount: 0,
      };

  // Recent transactions (last 6)
  const recentTransactions = [...activeBudgetTransactions]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  // Category breakdown
  const categoryTotals: Record<string, number> = {};
  for (const t of activeBudgetTransactions) {
    if (t.status === 'successful') {
      categoryTotals[t.categoryId] = (categoryTotals[t.categoryId] || 0) + t.amount;
    }
  }

  const topCategories = Object.entries(categoryTotals)
    .map(([catId, amount]) => {
      const cat = categories.find(c => c.id === catId);
      return {
        id: catId,
        name: cat?.name || catId,
        icon: cat?.icon || 'Tag',
        color: cat?.color || '#1B4332',
        amount,
        percentage: stats.totalSpent > 0 ? Math.round((amount / stats.totalSpent) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4);

  const getStatusBadge = (status: TransactionStatus) => {
    switch (status) {
      case 'successful':
        return (
          <span className="text-emerald-700 bg-emerald-50 text-[11px] font-medium px-2 py-0.5 rounded flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Successful
          </span>
        );
      case 'pending':
        return (
          <span className="text-blue-700 bg-blue-50 text-[11px] font-medium px-2 py-0.5 rounded flex items-center gap-1">
            <Clock className="w-3 h-3" /> Pending
          </span>
        );
      case 'failed':
        return (
          <span className="text-neutral-600 bg-neutral-100 text-[11px] font-medium px-2 py-0.5 rounded flex items-center gap-1">
            <XCircle className="w-3 h-3" /> Failed
          </span>
        );
      case 'refunded':
        return (
          <span className="text-teal-700 bg-teal-50 text-[11px] font-medium px-2 py-0.5 rounded flex items-center gap-1">
            <RotateCcw className="w-3 h-3" /> Refunded
          </span>
        );
    }
  };

  const periodOptions: { id: BudgetPeriodType; label: string }[] = [
    { id: 'daily', label: 'Daily' },
    { id: 'weekly', label: 'Weekly' },
    { id: 'monthly', label: 'Monthly' },
    { id: 'custom', label: 'Custom' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Welcome / Awareness Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-bold tracking-wider text-[#1B4332]">
              Spending Awareness Dashboard
            </span>
            <span className="text-xs text-neutral-400">·</span>
            <span className="text-xs text-neutral-500">
              {activeBudget ? activeBudget.name : 'Monthly Spending Budget'}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#191E1D] tracking-tight">
            Conscious Spending Balance
          </h1>
        </div>

        {/* Period Selector Tabs */}
        <div className="flex items-center gap-1 p-1 bg-white border border-neutral-200/90 rounded-xl shadow-2xs self-start md:self-auto">
          {periodOptions.map(p => (
            <button
              key={p.id}
              onClick={() => setSelectedPeriod(p.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                selectedPeriod === p.id
                  ? 'bg-[#1B4332] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Scenario Banner if any */}
      {activeScenarioNote && (
        <div className="p-3.5 bg-[#EBF7EE] border border-[#1B4332]/15 rounded-xl flex items-center justify-between gap-3 text-xs text-[#1B4332]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#2D6A4F] shrink-0" />
            <span className="font-medium">{activeScenarioNote}</span>
          </div>
          <button
            onClick={onOpenScenarioModal}
            className="text-xs font-semibold underline hover:text-[#2D6A4F] shrink-0"
          >
            Scenario Lab
          </button>
        </div>
      )}

      {/* Budget Alerts Banner (if triggered) */}
      {triggeredAlerts.length > 0 && (
        <div className="space-y-2">
          {triggeredAlerts.map(alert => (
            <div
              key={alert.id}
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                alert.thresholdPct >= 100
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : alert.thresholdPct >= 90
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-[#EBF7EE] border-[#74C69D]/30 text-[#1B4332]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                <div>
                  <span className="font-bold">
                    Budget Alert: {alert.thresholdPct}% threshold reached
                  </span>
                  <span className="text-neutral-600 ml-1">
                    ({alert.currentSpendingPct}% used · {formatMoney(alert.totalSpent, currency)} spent of{' '}
                    {formatMoney(alert.totalBudget, currency)})
                  </span>
                </div>
              </div>
              {!alert.isRead && (
                <button
                  onClick={() => markAlertAsRead(alert.id)}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-neutral-300 rounded hover:bg-neutral-50 transition-colors shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* PRIMARY FINTECH METRIC CARD: AVAILABLE SPENDING BUDGET (NOT BANK BALANCE) */}
      <div className="bg-gradient-to-br from-[#1B4332] via-[#21533F] to-[#16382A] text-white rounded-2xl p-6 md:p-8 shadow-sm relative overflow-hidden">
        <div className="relative z-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-[#74C69D] font-semibold">
                Available Spending Budget
              </div>
              <p className="text-xs text-[#D8F3DC]/80">
                Safe amount you can spend without exceeding your conscious plan
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-medium text-[#D8F3DC] self-start sm:self-auto">
              <ShieldCheck className="w-3.5 h-3.5 text-[#74C69D]" />
              <span>Conscious Budget Focus</span>
            </div>
          </div>

          {/* Huge Main Number */}
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight tabular-nums font-mono text-white">
              {formatMoney(stats.availableBudget, currency)}
            </span>
            <span className="text-sm sm:text-base text-[#D8F3DC]/80 font-medium">
              available right now
            </span>
          </div>

          {/* Secondary Tri-Metric Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-white/15">
            <div className="space-y-0.5">
              <span className="text-xs text-[#D8F3DC]/70">Total Budget</span>
              <div className="text-lg font-bold tabular-nums font-mono text-white">
                {formatMoney(stats.totalBudget, currency)}
              </div>
            </div>
            <div className="space-y-0.5">
              <span className="text-xs text-[#D8F3DC]/70">Total Spent</span>
              <div className="text-lg font-bold tabular-nums font-mono text-[#D8F3DC]">
                {formatMoney(stats.totalSpent, currency)}
              </div>
            </div>
            <div className="space-y-0.5">
              <span className="text-xs text-[#D8F3DC]/70">Spending Pace</span>
              <div className="text-lg font-bold tabular-nums font-mono text-white">
                {stats.usagePercentage}%
              </div>
            </div>
          </div>

          {/* Conscious Budget Progress Bar */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-[#D8F3DC]/80">
              <span>Budget Consumption Progress</span>
              <span className="font-mono tabular-nums">{stats.usagePercentage}% used</span>
            </div>
            <div className="w-full h-3 bg-white/20 rounded-full overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  stats.usagePercentage > 90
                    ? 'bg-rose-400'
                    : stats.usagePercentage > 75
                    ? 'bg-amber-300'
                    : 'bg-[#74C69D]'
                }`}
                style={{ width: `${Math.min(stats.usagePercentage, 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#D8F3DC]/60 font-mono">
              <span>0%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100% ({formatMoney(stats.totalBudget, currency)})</span>
            </div>
          </div>
        </div>
      </div>

      {/* QUICK ACTIONS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Quick Action 1: Check Before Spending (Payment Awareness) */}
        <button
          onClick={() => onNavigate('pay')}
          className="p-5 bg-white rounded-2xl border-2 border-[#1B4332] hover:bg-[#F2FAF4] transition-all text-left group shadow-xs space-y-2 relative"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#1B4332] text-white flex items-center justify-center group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded">
              Conscious Pay
            </span>
          </div>
          <div>
            <h2 className="text-base font-bold text-[#191E1D] group-hover:text-[#1B4332] transition-colors">
              Check Before Spending
            </h2>
            <p className="text-xs text-neutral-600 line-clamp-2">
              Simulate a payment to see its exact impact on your available budget before money leaves your hands.
            </p>
          </div>
        </button>

        {/* Quick Action 2: QR Safety & UPI Reputation */}
        <button
          onClick={() => onNavigate('reputation')}
          className="p-5 bg-white rounded-2xl border border-neutral-200/90 hover:border-[#1B4332]/40 hover:bg-[#FCFBF7] transition-all text-left group shadow-xs space-y-2"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#EBF7EE] text-[#1B4332] flex items-center justify-center group-hover:scale-105 transition-transform">
              <QrCode className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded">
              Community
            </span>
          </div>
          <div>
            <h2 className="text-base font-bold text-[#191E1D]">
              QR Safety & UPI Reputation
            </h2>
            <p className="text-xs text-neutral-600 line-clamp-2">
              Scan or lookup any UPI ID to check community scam warnings before confirming payment.
            </p>
          </div>
        </button>

        {/* Quick Action 3: Set / Edit Budget */}
        <button
          onClick={() => onNavigate('budgets')}
          className="p-5 bg-white rounded-2xl border border-neutral-200/90 hover:border-[#1B4332]/40 hover:bg-[#FCFBF7] transition-all text-left group shadow-xs space-y-2"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#EBF7EE] text-[#1B4332] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Layers className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:text-neutral-700 transition-colors" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#191E1D]">
              Set / Manage Budgets
            </h2>
            <p className="text-xs text-neutral-600 line-clamp-2">
              Configure daily, weekly, or monthly spending limits and category envelopes.
            </p>
          </div>
        </button>

        {/* Quick Action 4: View History */}
        <button
          onClick={() => onNavigate('transactions')}
          className="p-5 bg-white rounded-2xl border border-neutral-200/90 hover:border-[#1B4332]/40 hover:bg-[#FCFBF7] transition-all text-left group shadow-xs space-y-2"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#F5F2E9] text-[#191E1D] flex items-center justify-center group-hover:scale-105 transition-transform">
              <History className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:text-neutral-700 transition-colors" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#191E1D]">
              Transaction History
            </h2>
            <p className="text-xs text-neutral-600 line-clamp-2">
              Filter and audit completed, pending, failed, or refunded transactions.
            </p>
          </div>
        </button>
      </div>

      {/* DUAL COLUMN: RECENT TRANSACTIONS + SPENDING OVERVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Recent Transactions (2 cols on large screen) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#191E1D]">Recent Transactions</h2>
              <p className="text-xs text-neutral-500">
                Latest payment activities affecting your budget
              </p>
            </div>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#1B4332] hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="text-center py-8 text-neutral-400 text-xs">
              No transactions recorded for this period yet.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {recentTransactions.map(tx => {
                const cat = categories.find(c => c.id === tx.categoryId);
                const dateObj = new Date(tx.timestamp);
                const dateLabel = dateObj.toLocaleDateString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                });
                const timeLabel = dateObj.toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={tx.id}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-[#FCFBF7] transition-colors rounded-lg px-2 -mx-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#FCFBF7] border border-neutral-200 flex items-center justify-center shrink-0 text-[#1B4332]">
                        <CategoryIcon iconName={cat?.icon || 'Tag'} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#191E1D] truncate">
                          {tx.description}
                        </div>
                        <div className="text-[11px] text-neutral-500 flex items-center gap-1.5 truncate">
                          <span>{cat?.name || 'General'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{tx.paymentMethod}</span>
                          <span aria-hidden="true">·</span>
                          <span>{dateLabel}, {timeLabel}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <span className="text-sm font-bold text-[#191E1D] tabular-nums font-mono">
                        {formatMoney(tx.amount, currency)}
                      </span>
                      {getStatusBadge(tx.status)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick manual entry shortcut */}
          <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
            <span className="text-xs text-neutral-500">
              Pending holds are displayed separately; failed payments do not reduce your budget.
            </span>
            <button
              onClick={() => onNavigate('transactions', { openManual: true })}
              className="text-xs font-semibold text-[#1B4332] hover:text-[#2D6A4F] flex items-center gap-1"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Log Manual Entry</span>
            </button>
          </div>
        </div>

        {/* Right: Spending Overview by Category */}
        <div className="bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#191E1D]">Spending Overview</h2>
              <p className="text-xs text-neutral-500">Top category distribution</p>
            </div>
            <button
              onClick={() => onNavigate('insights')}
              className="text-xs font-semibold text-[#1B4332] hover:underline"
            >
              Insights
            </button>
          </div>

          {topCategories.length === 0 ? (
            <div className="text-center py-8 text-neutral-400 text-xs">
              No category spending recorded yet.
            </div>
          ) : (
            <div className="space-y-4">
              {topCategories.map(cat => (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <CategoryIcon iconName={cat.icon} className="w-3.5 h-3.5 text-[#1B4332]" />
                      <span className="font-semibold text-neutral-800">{cat.name}</span>
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[#191E1D]">
                      {formatMoney(cat.amount, currency)}
                      <span className="text-[11px] font-normal text-neutral-400 ml-1">
                        ({cat.percentage}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1B4332] rounded-full"
                      style={{ width: `${Math.min(cat.percentage, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Conscious Insight Snippet */}
          <div className="p-3.5 bg-[#FCFBF7] rounded-xl border border-neutral-200/80 space-y-1 text-xs">
            <div className="font-semibold text-[#1B4332] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F]" />
              Conscious Summary
            </div>
            <p className="text-neutral-600 leading-relaxed">
              You have used <strong>{stats.usagePercentage}%</strong> of your {activeBudget?.name || 'budget'}.{' '}
              {topCategories[0] ? (
                <>
                  <strong>{topCategories[0].name}</strong> is your highest spending category at{' '}
                  {formatMoney(topCategories[0].amount, currency)}.
                </>
              ) : null}
            </p>
          </div>

          {/* Scenario Tester Banner Button */}
          <button
            onClick={onOpenScenarioModal}
            className="w-full py-2.5 px-3 bg-[#EBF7EE] hover:bg-[#D8F3DC] text-[#1B4332] text-xs font-semibold rounded-xl border border-[#1B4332]/20 transition-colors flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-[#2D6A4F]" />
            <span>Open Test Scenarios Lab</span>
          </button>
        </div>
      </div>
    </div>
  );
};
