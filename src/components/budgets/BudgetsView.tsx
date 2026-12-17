import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { calculateBudgetStats, formatMoney, getMonthDateRange, getWeekDateRange, getTodayDateString } from '../../utils/money';
import { CategoryIcon, AVAILABLE_ICONS } from '../common/CategoryIcon';
import {
  Layers,
  Plus,
  Calendar,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Bell,
  X,
  Sparkles,
  PieChart,
  Tag,
} from 'lucide-react';
import { Budget, BudgetPeriodType, BudgetAlertRule } from '../../types';

export const BudgetsView: React.FC = () => {
  const {
    budgets,
    activeBudget,
    setActiveBudgetId,
    createBudget,
    updateBudget,
    deleteBudget,
    categories,
    addCustomCategory,
    transactions,
    currentUser,
    alertRules,
    setAlertRules,
  } = useApp();

  const currency = currentUser?.currency || '₹';

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [isCustomCategoryModalOpen, setIsCustomCategoryModalOpen] = useState(false);

  // Form states for Create/Edit
  const [budgetName, setBudgetName] = useState('Monthly Spending Budget');
  const [budgetAmount, setBudgetAmount] = useState('10000');
  const [period, setPeriod] = useState<BudgetPeriodType>('monthly');
  const [startDate, setStartDate] = useState(getMonthDateRange().start);
  const [endDate, setEndDate] = useState(getMonthDateRange().end);
  const [categoryLimits, setCategoryLimits] = useState<Record<string, string>>({
    food: '4000',
    transport: '1500',
    bills: '2000',
    shopping: '1500',
    entertainment: '1000',
  });

  // Custom Category form states
  const [customCatName, setCustomCatName] = useState('');
  const [customCatIcon, setCustomCatIcon] = useState('Tag');
  const [customCatColor, setCustomCatColor] = useState('#1B4332');

  // Custom alert threshold input
  const [customThresholdInput, setCustomThresholdInput] = useState('');

  // Handle period change in modal
  const handlePeriodChange = (newPeriod: BudgetPeriodType) => {
    setPeriod(newPeriod);
    const today = getTodayDateString();
    if (newPeriod === 'daily') {
      setStartDate(today);
      setEndDate(today);
    } else if (newPeriod === 'weekly') {
      const week = getWeekDateRange();
      setStartDate(week.start);
      setEndDate(week.end);
    } else if (newPeriod === 'monthly') {
      const month = getMonthDateRange();
      setStartDate(month.start);
      setEndDate(month.end);
    }
  };

  const handleOpenCreate = () => {
    setEditingBudget(null);
    setBudgetName('New Spending Budget');
    setBudgetAmount('10000');
    setPeriod('monthly');
    const month = getMonthDateRange();
    setStartDate(month.start);
    setEndDate(month.end);
    setCategoryLimits({ food: '4000', transport: '1500', bills: '2000' });
    setIsCreateModalOpen(true);
  };

  const handleOpenEdit = (b: Budget) => {
    setEditingBudget(b);
    setBudgetName(b.name);
    setBudgetAmount(String(b.amount));
    setPeriod(b.period);
    setStartDate(b.startDate);
    setEndDate(b.endDate);
    const formattedLimits: Record<string, string> = {};
    if (b.categoryLimits) {
      Object.entries(b.categoryLimits).forEach(([k, v]) => {
        formattedLimits[k] = String(v);
      });
    }
    setCategoryLimits(formattedLimits);
    setIsCreateModalOpen(true);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(budgetAmount) || 0;
    if (amountNum <= 0) return;

    const parsedLimits: Record<string, number> = {};
    Object.entries(categoryLimits).forEach(([k, v]) => {
      const lim = parseFloat(v);
      if (!isNaN(lim) && lim > 0) {
        parsedLimits[k] = lim;
      }
    });

    if (editingBudget) {
      updateBudget(editingBudget.id, {
        name: budgetName.trim() || 'Budget',
        amount: amountNum,
        period,
        startDate,
        endDate,
        categoryLimits: parsedLimits,
      });
    } else {
      createBudget({
        name: budgetName.trim() || 'Budget',
        amount: amountNum,
        period,
        startDate,
        endDate,
        categoryLimits: parsedLimits,
      });
    }

    setIsCreateModalOpen(false);
  };

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCatName.trim()) return;
    addCustomCategory(customCatName.trim(), customCatIcon, customCatColor);
    setCustomCatName('');
    setIsCustomCategoryModalOpen(false);
  };

  // Toggle Alert Threshold
  const toggleAlertThreshold = (threshold: number) => {
    if (!activeBudget) return;
    const existing = alertRules.find(r => r.budgetId === activeBudget.id && r.thresholdPct === threshold);
    if (existing) {
      setAlertRules(alertRules.map(r => (r.id === existing.id ? { ...r, isEnabled: !r.isEnabled } : r)));
    } else {
      const newRule: BudgetAlertRule = {
        id: `rule_${activeBudget.id}_${threshold}`,
        budgetId: activeBudget.id,
        thresholdPct: threshold,
        isEnabled: true,
      };
      setAlertRules([...alertRules, newRule]);
    }
  };

  const handleAddCustomThreshold = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBudget) return;
    const th = parseInt(customThresholdInput);
    if (!isNaN(th) && th > 0 && th <= 150) {
      toggleAlertThreshold(th);
      setCustomThresholdInput('');
    }
  };

  // Active budget category limits analysis
  const activeStats = activeBudget
    ? calculateBudgetStats(activeBudget.amount, transactions.filter(t => t.budgetId === activeBudget.id))
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-bold tracking-wider text-[#1B4332]">
              Budget Architecture
            </span>
            <span className="text-xs text-neutral-400">·</span>
            <span className="text-xs text-neutral-500">Limits & Envelopes</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#191E1D] tracking-tight">
            Budget Management
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCustomCategoryModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-[#1B4332] bg-white border border-[#1B4332]/25 rounded-xl hover:bg-neutral-50 transition-colors flex items-center gap-1.5"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Add Custom Category</span>
          </button>
          <button
            onClick={handleOpenCreate}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4332] rounded-xl hover:bg-[#2D6A4F] transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Budget</span>
          </button>
        </div>
      </div>

      {/* BUDGET CARDS LIST */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {budgets.map(b => {
          const bTxs = transactions.filter(t => t.budgetId === b.id);
          const bStats = calculateBudgetStats(b.amount, bTxs);
          const isActive = activeBudget?.id === b.id;

          return (
            <div
              key={b.id}
              onClick={() => setActiveBudgetId(b.id)}
              className={`p-5 rounded-2xl border transition-all cursor-pointer relative space-y-4 shadow-xs ${
                isActive
                  ? 'bg-white border-[#1B4332] ring-2 ring-[#1B4332]/20 shadow-sm'
                  : 'bg-white/80 border-neutral-200 hover:border-neutral-300'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#191E1D]">{b.name}</h2>
                    {isActive && (
                      <span className="text-[10px] uppercase font-bold text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500 capitalize flex items-center gap-1 pt-0.5">
                    <span>{b.period} period</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {b.startDate} to {b.endDate}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      handleOpenEdit(b);
                    }}
                    className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-md hover:bg-neutral-100"
                    title="Edit budget"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {budgets.length > 1 && (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        if (confirm(`Delete budget "${b.name}"?`)) {
                          deleteBudget(b.id);
                        }
                      }}
                      className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-md hover:bg-rose-50"
                      title="Delete budget"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Numbers */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100">
                <div>
                  <span className="text-[11px] text-neutral-500 block">Total Budget</span>
                  <span className="text-base font-bold text-[#191E1D] font-mono tabular-nums">
                    {formatMoney(bStats.totalBudget, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 block">Available</span>
                  <span
                    className={`text-base font-bold font-mono tabular-nums ${
                      bStats.availableBudget < 0 ? 'text-rose-600' : 'text-[#1B4332]'
                    }`}
                  >
                    {formatMoney(bStats.availableBudget, currency)}
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-neutral-500">
                  <span>Spent: {formatMoney(bStats.totalSpent, currency)}</span>
                  <span className="font-mono tabular-nums">{bStats.usagePercentage}%</span>
                </div>
                <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      bStats.usagePercentage > 90
                        ? 'bg-rose-500'
                        : bStats.usagePercentage > 75
                        ? 'bg-amber-400'
                        : 'bg-[#1B4332]'
                    }`}
                    style={{ width: `${Math.min(bStats.usagePercentage, 100)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ACTIVE BUDGET DETAILS & CATEGORY LIMITS */}
      {activeBudget && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Category Envelopes (2 cols) */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#191E1D]">
                  Category Spending Envelopes
                </h2>
                <p className="text-xs text-neutral-500">
                  Target spending limits for {activeBudget.name}
                </p>
              </div>
              <button
                onClick={() => handleOpenEdit(activeBudget)}
                className="text-xs font-semibold text-[#1B4332] hover:underline"
              >
                Configure Envelopes
              </button>
            </div>

            {/* List category limits */}
            <div className="space-y-4 pt-1">
              {categories.map(cat => {
                const limit = activeBudget.categoryLimits?.[cat.id];
                const catSpent = transactions
                  .filter(
                    t =>
                      t.budgetId === activeBudget.id &&
                      t.categoryId === cat.id &&
                      t.status === 'successful'
                  )
                  .reduce((sum, t) => sum + t.amount, 0);

                const usagePct = limit ? Math.round((catSpent / limit) * 100) : 0;
                const isOver = limit ? catSpent > limit : false;

                return (
                  <div key={cat.id} className="p-3 bg-[#FCFBF7] rounded-xl border border-neutral-200/70 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-white border border-neutral-200 flex items-center justify-center text-[#1B4332]">
                          <CategoryIcon iconName={cat.icon} className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-neutral-800">{cat.name}</span>
                        {cat.isCustom && (
                          <span className="text-[10px] bg-neutral-200 text-neutral-700 px-1.5 py-0.2 rounded">
                            Custom
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-neutral-500">
                          Spent: <strong>{formatMoney(catSpent, currency)}</strong>
                        </span>
                        {limit ? (
                          <span className="text-neutral-700">
                            Limit: <strong>{formatMoney(limit, currency)}</strong>
                          </span>
                        ) : (
                          <span className="text-neutral-400 italic">No limit</span>
                        )}
                      </div>
                    </div>

                    {limit && (
                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isOver ? 'bg-rose-500' : usagePct > 80 ? 'bg-amber-400' : 'bg-[#2D6A4F]'
                            }`}
                            style={{ width: `${Math.min(usagePct, 100)}%` }}
                          />
                        </div>
                        {isOver && (
                          <span className="text-[10px] font-semibold text-rose-600 block">
                            Exceeds envelope by {formatMoney(catSpent - limit, currency)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Budget Alerts Manager (Section 10) */}
          <div className="bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#1B4332]" />
                <h2 className="text-base font-bold text-[#191E1D]">Budget Alert Settings</h2>
              </div>
              <p className="text-xs text-neutral-500">
                Receive conscious notification when spending hits defined milestones for {activeBudget.name}.
              </p>
            </div>

            {/* Standard alert thresholds: 50%, 75%, 90%, 100% */}
            <div className="space-y-2.5">
              {[50, 75, 90, 100].map(th => {
                const rule = alertRules.find(
                  r => r.budgetId === activeBudget.id && r.thresholdPct === th
                );
                const isEnabled = rule ? rule.isEnabled : true;
                const isTriggered = activeStats ? activeStats.usagePercentage >= th : false;

                return (
                  <label
                    key={th}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                      isTriggered
                        ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                        : 'bg-[#FCFBF7] border-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => toggleAlertThreshold(th)}
                        className="rounded border-neutral-300 text-[#1B4332] focus:ring-[#1B4332]"
                      />
                      <span className="text-xs font-semibold">{th}% of Total Budget</span>
                    </div>

                    <div className="text-xs">
                      {isTriggered ? (
                        <span className="text-[11px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                          Reached
                        </span>
                      ) : (
                        <span className="text-neutral-400 font-mono">
                          {formatMoney((activeBudget.amount * th) / 100, currency)}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Add Custom Threshold */}
            <form onSubmit={handleAddCustomThreshold} className="space-y-2 pt-2 border-t border-neutral-100">
              <label htmlFor="custom-threshold" className="block text-xs font-semibold text-neutral-700">
                Custom Threshold (%)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="custom-threshold"
                  type="number"
                  min="1"
                  max="150"
                  value={customThresholdInput}
                  onChange={e => setCustomThresholdInput(e.target.value)}
                  placeholder="e.g. 85"
                  className="w-full px-3 py-2 text-xs bg-[#FCFBF7] border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                />
                <button
                  type="submit"
                  disabled={!customThresholdInput}
                  className="px-3 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-lg hover:bg-[#2D6A4F] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  Add Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT BUDGET MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1B4332] text-white">
              <h2 className="text-base font-semibold">
                {editingBudget ? 'Edit Budget' : 'Create New Spending Budget'}
              </h2>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="p-6 overflow-y-auto space-y-5">
              {/* Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Budget Name
                </label>
                <input
                  type="text"
                  required
                  value={budgetName}
                  onChange={e => setBudgetName(e.target.value)}
                  placeholder="e.g. Monthly Living Budget, Goa Vacation"
                  className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:ring-2 focus:ring-[#1B4332] focus:outline-none"
                />
              </div>

              {/* Amount */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Budget Amount ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  required
                  value={budgetAmount}
                  onChange={e => setBudgetAmount(e.target.value)}
                  className="w-full px-4 py-2.5 text-lg font-bold font-mono border border-neutral-300 rounded-xl focus:ring-2 focus:ring-[#1B4332] focus:outline-none tabular-nums"
                />
              </div>

              {/* Period selection */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Budget Period
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['daily', 'weekly', 'monthly', 'custom'] as BudgetPeriodType[]).map(p => (
                    <button
                      type="button"
                      key={p}
                      onClick={() => handlePeriodChange(p)}
                      className={`py-2 text-xs font-semibold capitalize rounded-lg border transition-colors ${
                        period === p
                          ? 'bg-[#1B4332] text-white border-[#1B4332]'
                          : 'bg-[#FCFBF7] text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Start & End Date */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-700 uppercase">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-700 uppercase">
                    End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              {/* Category Envelopes (Optional) */}
              <div className="space-y-2 pt-2 border-t border-neutral-200">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-neutral-700 uppercase">
                    Category Limits (Optional Envelopes)
                  </label>
                  <span className="text-[11px] text-neutral-400">Leave blank if unrestricted</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {categories.map(cat => (
                    <div key={cat.id} className="flex items-center gap-2 p-2 bg-[#FCFBF7] rounded-lg border border-neutral-200 text-xs">
                      <span className="truncate flex-1 font-medium text-neutral-700">{cat.name}:</span>
                      <input
                        type="number"
                        placeholder="Limit"
                        value={categoryLimits[cat.id] || ''}
                        onChange={e =>
                          setCategoryLimits({ ...categoryLimits, [cat.id]: e.target.value })
                        }
                        className="w-20 px-2 py-1 text-xs border border-neutral-300 rounded font-mono tabular-nums text-right"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-lg shadow-xs"
                >
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD CUSTOM CATEGORY MODAL */}
      {isCustomCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1B4332] text-white">
              <h2 className="text-base font-semibold">Add Custom Category</h2>
              <button
                onClick={() => setIsCustomCategoryModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomCategory} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={customCatName}
                  onChange={e => setCustomCatName(e.target.value)}
                  placeholder="e.g. Pet Care, Subscriptions, Hobbies"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl focus:ring-1 focus:ring-[#1B4332] focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Select Icon
                </label>
                <div className="grid grid-cols-5 gap-2 max-h-40 overflow-y-auto p-1 border border-neutral-200 rounded-xl">
                  {AVAILABLE_ICONS.map(ic => {
                    const isSelected = customCatIcon === ic.name;
                    return (
                      <button
                        type="button"
                        key={ic.name}
                        onClick={() => setCustomCatIcon(ic.name)}
                        className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition-colors ${
                          isSelected
                            ? 'bg-[#EBF7EE] border-[#1B4332] text-[#1B4332]'
                            : 'border-transparent text-neutral-600 hover:bg-neutral-100'
                        }`}
                        title={ic.label}
                      >
                        <CategoryIcon iconName={ic.name} className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCustomCategoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-lg shadow-xs"
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
