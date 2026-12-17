import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { calculateBudgetStats, formatMoney } from '../../utils/money';
import { CategoryIcon } from '../common/CategoryIcon';
import {
  Search,
  Filter,
  Plus,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Calendar,
  X,
  CreditCard,
  FileText,
  Trash2,
  Eye,
} from 'lucide-react';
import { Transaction, TransactionStatus } from '../../types';

interface TransactionHistoryViewProps {
  initialOpenManual?: boolean;
}

export const TransactionHistoryView: React.FC<TransactionHistoryViewProps> = ({
  initialOpenManual = false,
}) => {
  const {
    transactions,
    activeBudget,
    categories,
    currentUser,
    addManualTransaction,
    updateTransactionStatus,
    deleteTransaction,
  } = useApp();

  const currency = currentUser?.currency || '₹';

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // Modals
  const [isManualModalOpen, setIsManualModalOpen] = useState(initialOpenManual);
  const [inspectingTx, setInspectingTx] = useState<Transaction | null>(null);

  // Manual entry form state
  const [manualAmount, setManualAmount] = useState('');
  const [manualCategoryId, setManualCategoryId] = useState(categories[0]?.id || 'food');
  const [manualDescription, setManualDescription] = useState('');
  const [manualPaymentMethod, setManualPaymentMethod] = useState('UPI / Google Pay');
  const [manualStatus, setManualStatus] = useState<TransactionStatus>('successful');
  const [manualNotes, setManualNotes] = useState('');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 16));

  // Filtered transactions
  const filteredList = useMemo(() => {
    return transactions.filter(t => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesDesc = t.description.toLowerCase().includes(q);
        const matchesMethod = t.paymentMethod.toLowerCase().includes(q);
        const matchesNotes = t.notes?.toLowerCase().includes(q) || false;
        if (!matchesDesc && !matchesMethod && !matchesNotes) return false;
      }

      // Category
      if (selectedCategoryFilter !== 'all' && t.categoryId !== selectedCategoryFilter) {
        return false;
      }

      // Status
      if (selectedStatusFilter !== 'all' && t.status !== selectedStatusFilter) {
        return false;
      }

      // Date range
      if (startDateFilter) {
        const txDate = t.timestamp.slice(0, 10);
        if (txDate < startDateFilter) return false;
      }
      if (endDateFilter) {
        const txDate = t.timestamp.slice(0, 10);
        if (txDate > endDateFilter) return false;
      }

      return true;
    }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [transactions, searchQuery, selectedCategoryFilter, selectedStatusFilter, startDateFilter, endDateFilter]);

  // Overall calculations across all transactions or current budget
  const overallStats = useMemo(() => {
    let completed = 0;
    let pending = 0;
    let refunded = 0;
    let failed = 0;

    for (const t of filteredList) {
      if (t.status === 'successful') completed += t.amount;
      else if (t.status === 'pending') pending += t.amount;
      else if (t.status === 'refunded') refunded += t.amount;
      else if (t.status === 'failed') failed += t.amount;
    }

    return { completed, pending, refunded, failed };
  }, [filteredList]);

  const handleCreateManualTx = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(manualAmount);
    if (!parsed || parsed <= 0) return;

    addManualTransaction({
      amount: parsed,
      categoryId: manualCategoryId,
      description: manualDescription.trim() || 'Manual Entry',
      paymentMethod: manualPaymentMethod,
      status: manualStatus,
      timestamp: new Date(manualDate).toISOString(),
      notes: manualNotes.trim() || undefined,
    });

    setManualAmount('');
    setManualDescription('');
    setManualNotes('');
    setIsManualModalOpen(false);
  };

  const getStatusBadge = (status: TransactionStatus) => {
    switch (status) {
      case 'successful':
        return (
          <span className="text-emerald-800 bg-emerald-100/80 text-[11px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-700" /> Completed
          </span>
        );
      case 'pending':
        return (
          <span className="text-blue-800 bg-blue-100/80 text-[11px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
            <Clock className="w-3 h-3 text-blue-700" /> Pending Hold
          </span>
        );
      case 'failed':
        return (
          <span className="text-neutral-700 bg-neutral-200/90 text-[11px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
            <XCircle className="w-3 h-3 text-neutral-500" /> Failed (No Impact)
          </span>
        );
      case 'refunded':
        return (
          <span className="text-teal-800 bg-teal-100/80 text-[11px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
            <RotateCcw className="w-3 h-3 text-teal-700" /> Refunded
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-bold tracking-wider text-[#1B4332]">
              Audit & Ledger
            </span>
            <span className="text-xs text-neutral-400">·</span>
            <span className="text-xs text-neutral-500">All Payment Activities</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#191E1D] tracking-tight">
            Transaction History
          </h1>
        </div>

        <button
          onClick={() => setIsManualModalOpen(true)}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4332] rounded-xl hover:bg-[#2D6A4F] transition-colors flex items-center gap-1.5 shadow-xs self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Log Manual Transaction</span>
        </button>
      </div>

      {/* THREE SUMMARY STRIPS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 bg-white rounded-xl border border-neutral-200/90 space-y-1 shadow-2xs">
          <span className="text-xs font-medium text-neutral-500 block">
            Completed Spending (Affects Budget)
          </span>
          <div className="text-2xl font-bold text-[#1B4332] font-mono tabular-nums">
            {formatMoney(overallStats.completed, currency)}
          </div>
          <span className="text-[11px] text-neutral-400">
            Deducted from active budget
          </span>
        </div>

        <div className="p-4 bg-white rounded-xl border border-neutral-200/90 space-y-1 shadow-2xs">
          <span className="text-xs font-medium text-blue-700 block">
            Pending Holds (Held Separately)
          </span>
          <div className="text-2xl font-bold text-blue-900 font-mono tabular-nums">
            {formatMoney(overallStats.pending, currency)}
          </div>
          <span className="text-[11px] text-neutral-400">
            Awaiting final bank settlement
          </span>
        </div>

        <div className="p-4 bg-white rounded-xl border border-neutral-200/90 space-y-1 shadow-2xs">
          <span className="text-xs font-medium text-teal-700 block">
            Refunds & Credits Restored
          </span>
          <div className="text-2xl font-bold text-teal-900 font-mono tabular-nums">
            {formatMoney(overallStats.refunded, currency)}
          </div>
          <span className="text-[11px] text-neutral-400">
            Returned safely to spending buffer
          </span>
        </div>
      </div>

      {/* FILTER CONTROLS BAR */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200/90 space-y-3 shadow-xs">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search description, merchant, payment method..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-[#FCFBF7] border border-neutral-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
            />
          </div>

          {/* Category Filter */}
          <select
            value={selectedCategoryFilter}
            onChange={e => setSelectedCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FCFBF7] border border-neutral-200 rounded-xl focus:outline-none text-neutral-700"
          >
            <option value="all">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatusFilter}
            onChange={e => setSelectedStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FCFBF7] border border-neutral-200 rounded-xl focus:outline-none text-neutral-700"
          >
            <option value="all">All Statuses</option>
            <option value="successful">Completed (Successful)</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>

          {/* Date range */}
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <input
              type="date"
              value={startDateFilter}
              onChange={e => setStartDateFilter(e.target.value)}
              className="px-2 py-1.5 text-xs bg-[#FCFBF7] border border-neutral-200 rounded-lg focus:outline-none"
              title="Start Date"
            />
            <span>to</span>
            <input
              type="date"
              value={endDateFilter}
              onChange={e => setEndDateFilter(e.target.value)}
              className="px-2 py-1.5 text-xs bg-[#FCFBF7] border border-neutral-200 rounded-lg focus:outline-none"
              title="End Date"
            />
          </div>

          {/* Clear filters */}
          {(searchQuery || selectedCategoryFilter !== 'all' || selectedStatusFilter !== 'all' || startDateFilter || endDateFilter) && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategoryFilter('all');
                setSelectedStatusFilter('all');
                setStartDateFilter('');
                setEndDateFilter('');
              }}
              className="px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* TRANSACTIONS TABLE / LIST */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-xs overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <FileText className="w-8 h-8 text-neutral-300 mx-auto" />
            <h3 className="text-sm font-semibold text-neutral-700">No transactions match your criteria</h3>
            <p className="text-xs text-neutral-400">Try adjusting your filters or search keywords.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FCFBF7] border-b border-neutral-200 text-neutral-500 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Merchant / Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredList.map(tx => {
                  const cat = categories.find(c => c.id === tx.categoryId);
                  const dateObj = new Date(tx.timestamp);
                  const formattedDate = dateObj.toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  });
                  const formattedTime = dateObj.toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr
                      key={tx.id}
                      onClick={() => setInspectingTx(tx)}
                      className="hover:bg-[#FCFBF7] transition-colors cursor-pointer"
                    >
                      {/* Description & ID */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                          <span>{tx.description}</span>
                          {tx.isSimulated && (
                            <span className="text-[10px] bg-[#EBF7EE] text-[#1B4332] px-1.5 py-0.2 rounded font-medium">
                              Simulated
                            </span>
                          )}
                        </div>
                        {tx.notes && (
                          <div className="text-[11px] text-neutral-400 truncate max-w-xs">
                            {tx.notes}
                          </div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-neutral-700">
                          <CategoryIcon iconName={cat?.icon || 'Tag'} className="w-3.5 h-3.5 text-[#1B4332]" />
                          <span>{cat?.name || 'General'}</span>
                        </div>
                      </td>

                      {/* Payment Method */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-neutral-600">
                        {tx.paymentMethod}
                      </td>

                      {/* Date & Time */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-neutral-500 font-mono text-[11px]">
                        <div>{formattedDate}</div>
                        <div className="text-[10px] text-neutral-400">{formattedTime}</div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(tx.status)}
                      </td>

                      {/* Amount */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={`text-sm font-bold font-mono tabular-nums ${
                            tx.status === 'refunded'
                              ? 'text-teal-700'
                              : tx.status === 'failed'
                              ? 'text-neutral-400 line-through'
                              : 'text-neutral-900'
                          }`}
                        >
                          {tx.status === 'refunded' ? '+' : ''}
                          {formatMoney(tx.amount, currency)}
                        </span>
                      </td>

                      {/* Quick Action Button */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            setInspectingTx(tx);
                          }}
                          className="px-2.5 py-1 text-xs text-[#1B4332] bg-[#FCFBF7] hover:bg-[#EBF7EE] border border-neutral-200 rounded-md transition-colors"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* INSPECT TRANSACTION DETAILS DRAWER / MODAL */}
      {inspectingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden space-y-4 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h2 className="text-base font-bold text-[#191E1D]">Transaction Audit Record</h2>
              <button
                onClick={() => setInspectingTx(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Transaction ID</span>
                <span className="font-mono text-neutral-700">{inspectingTx.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Description</span>
                <span className="font-semibold text-neutral-800">{inspectingTx.description}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Amount</span>
                <span className="font-bold text-base text-[#191E1D] font-mono tabular-nums">
                  {formatMoney(inspectingTx.amount, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Category</span>
                <span className="font-medium text-neutral-800">
                  {categories.find(c => c.id === inspectingTx.categoryId)?.name}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Payment Method</span>
                <span className="text-neutral-700">{inspectingTx.paymentMethod}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Timestamp</span>
                <span className="font-mono text-neutral-600">
                  {new Date(inspectingTx.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Current Status</span>
                <div>{getStatusBadge(inspectingTx.status)}</div>
              </div>
              {inspectingTx.notes && (
                <div className="p-3 bg-[#FCFBF7] rounded-lg border border-neutral-200">
                  <span className="text-[11px] font-semibold text-neutral-500 block mb-0.5">
                    Conscious Note:
                  </span>
                  <p className="text-neutral-700">{inspectingTx.notes}</p>
                </div>
              )}
            </div>

            {/* Status change actions */}
            <div className="pt-3 border-t border-neutral-100 space-y-2">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase block">
                Manage Status & Budget Flow
              </span>
              <div className="flex flex-wrap gap-2">
                {inspectingTx.status === 'pending' && (
                  <button
                    onClick={() => {
                      updateTransactionStatus(inspectingTx.id, 'successful');
                      setInspectingTx(null);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100 rounded-lg hover:bg-emerald-200 transition-colors"
                  >
                    Mark as Completed
                  </button>
                )}
                {inspectingTx.status === 'successful' && (
                  <button
                    onClick={() => {
                      updateTransactionStatus(inspectingTx.id, 'refunded');
                      setInspectingTx(null);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-100 rounded-lg hover:bg-teal-200 transition-colors"
                  >
                    Mark as Refunded
                  </button>
                )}
                {inspectingTx.status !== 'failed' && (
                  <button
                    onClick={() => {
                      updateTransactionStatus(inspectingTx.id, 'failed');
                      setInspectingTx(null);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors"
                  >
                    Mark as Failed
                  </button>
                )}
                <button
                  onClick={() => {
                    if (confirm('Delete this transaction?')) {
                      deleteTransaction(inspectingTx.id);
                      setInspectingTx(null);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg hover:bg-rose-100 transition-colors flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOG MANUAL TRANSACTION MODAL */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1B4332] text-white">
              <h2 className="text-base font-semibold">Log Manual Transaction</h2>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManualTx} className="p-6 overflow-y-auto space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Amount ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={manualAmount}
                  onChange={e => setManualAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-4 py-2.5 text-lg font-bold font-mono border border-neutral-300 rounded-xl focus:ring-2 focus:ring-[#1B4332] focus:outline-none tabular-nums"
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Description / Merchant
                </label>
                <input
                  type="text"
                  required
                  value={manualDescription}
                  onChange={e => setManualDescription(e.target.value)}
                  placeholder="e.g. Neighborhood Farmers Market"
                  className="w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-700 uppercase">
                    Category
                  </label>
                  <select
                    value={manualCategoryId}
                    onChange={e => setManualCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none text-neutral-800"
                  >
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-700 uppercase">
                    Status
                  </label>
                  <select
                    value={manualStatus}
                    onChange={e => setManualStatus(e.target.value as TransactionStatus)}
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none text-neutral-800"
                  >
                    <option value="successful">Completed (Reduces Budget)</option>
                    <option value="pending">Pending (Separate Hold)</option>
                    <option value="failed">Failed (No Impact)</option>
                    <option value="refunded">Refunded (Restores Budget)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-700 uppercase">
                    Payment Method
                  </label>
                  <select
                    value={manualPaymentMethod}
                    onChange={e => setManualPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none text-neutral-800"
                  >
                    <option value="UPI / Google Pay">UPI / Google Pay</option>
                    <option value="UPI / PhonePe">UPI / PhonePe</option>
                    <option value="UPI / Paytm">UPI / Paytm</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Net Banking">Net Banking</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-700 uppercase">
                    Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={manualDate}
                    onChange={e => setManualDate(e.target.value)}
                    className="w-full px-2 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-700 uppercase">
                  Notes
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={e => setManualNotes(e.target.value)}
                  placeholder="Optional conscious notes"
                  className="w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-lg shadow-xs"
                >
                  Log Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
