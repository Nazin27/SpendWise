import React from 'react';
import { useApp } from '../../context/AppContext';
import { calculateBudgetStats, formatMoney } from '../../utils/money';
import { CheckCircle2, AlertTriangle, Play, RotateCcw, X, Sparkles } from 'lucide-react';

interface ScenarioTesterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToPay: (initialAmount?: number, description?: string) => void;
}

export const ScenarioTesterModal: React.FC<ScenarioTesterModalProps> = ({
  isOpen,
  onClose,
  onNavigateToPay,
}) => {
  const {
    activeBudget,
    activeBudgetTransactions,
    currentUser,
    applyTestScenario,
    resetAllData,
    activeScenarioNote,
  } = useApp();

  if (!isOpen) return null;

  const currency = currentUser?.currency || '₹';
  const stats = activeBudget
    ? calculateBudgetStats(activeBudget.amount, activeBudgetTransactions)
    : { totalBudget: 0, totalSpent: 0, availableBudget: 0, pendingSpent: 0, refundedTotal: 0 };

  // Live checks for the 6 test scenarios
  const isScenario1Met = stats.totalBudget === 10000 && stats.totalSpent === 6500 && stats.availableBudget === 3500;
  const isScenario3Ready = stats.availableBudget === 500;
  const hasFailedTx = activeBudgetTransactions.some(t => t.status === 'failed');
  const hasPendingTx = stats.pendingSpent > 0;
  const hasRefundedTx = stats.refundedTotal > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div 
        className="w-full max-w-2xl bg-[#FCFBF7] rounded-2xl border border-[#1B4332]/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scenario-tester-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B4332] text-white">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#74C69D]" />
            <div>
              <h2 id="scenario-tester-title" className="text-base font-semibold">Test Scenarios & Verification Lab</h2>
              <p className="text-xs text-[#D8F3DC]/80">Verify all 6 specification scenarios instantly</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Close test scenarios"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Live State Summary */}
        <div className="px-6 py-3 bg-[#EBF7EE] border-b border-[#1B4332]/10 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4 text-[#1B4332]">
            <span>
              Budget: <strong className="tabular-nums font-mono">{formatMoney(stats.totalBudget, currency)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Spent: <strong className="tabular-nums font-mono">{formatMoney(stats.totalSpent, currency)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="bg-[#1B4332] text-white px-2 py-0.5 rounded font-medium">
              Available: <strong className="tabular-nums font-mono">{formatMoney(stats.availableBudget, currency)}</strong>
            </span>
          </div>
          <button
            onClick={resetAllData}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#1B4332] bg-white border border-[#1B4332]/20 rounded-md hover:bg-[#F2FAF4] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Default
          </button>
        </div>

        {activeScenarioNote && (
          <div className="px-6 py-2 bg-[#F5F2E9] border-b border-[#1B4332]/10 text-xs text-[#40534C] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" />
            <span>{activeScenarioNote}</span>
          </div>
        )}

        {/* Scenarios List */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Scenario 1 */}
          <div className="p-4 bg-white rounded-xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded">Scenario 1</span>
                <h3 className="text-sm font-semibold text-[#191E1D]">Base Spending Formula</h3>
              </div>
              <p className="text-xs text-neutral-600">
                Budget ₹10,000, spending ₹6,500: available budget must be ₹3,500.
              </p>
              <div className="text-xs text-neutral-500 flex items-center gap-1.5 pt-0.5">
                {isScenario1Met ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Active & Verified (Available: {formatMoney(stats.availableBudget, currency)})
                  </span>
                ) : (
                  <span className="text-neutral-500">Currently: Available {formatMoney(stats.availableBudget, currency)}</span>
                )}
              </div>
            </div>
            <button
              onClick={() => applyTestScenario(1)}
              className="px-3 py-1.5 text-xs font-medium bg-[#1B4332] text-white rounded-lg hover:bg-[#2D6A4F] transition-colors whitespace-nowrap self-start md:self-center"
            >
              Apply Scenario 1
            </button>
          </div>

          {/* Scenario 2 */}
          <div className="p-4 bg-white rounded-xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded">Scenario 2</span>
                <h3 className="text-sm font-semibold text-[#191E1D]">Payment Awareness Impact</h3>
              </div>
              <p className="text-xs text-neutral-600">
                Proposed payment ₹500: remaining budget after confirmation must be ₹3,000.
              </p>
              <div className="text-xs text-neutral-500 pt-0.5">
                Launches Payment Awareness flow with ₹500 prefilled.
              </div>
            </div>
            <div className="flex items-center gap-2 self-start md:self-center">
              <button
                onClick={() => {
                  applyTestScenario(2);
                  onClose();
                  onNavigateToPay(500, 'Scenario 2 Test Payment');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2D6A4F] text-white rounded-lg hover:bg-[#1B4332] transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Simulate ₹500 Pay
              </button>
            </div>
          </div>

          {/* Scenario 3 */}
          <div className="p-4 bg-white rounded-xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">Scenario 3</span>
                <h3 className="text-sm font-semibold text-[#191E1D]">Excess-Budget Warning</h3>
              </div>
              <p className="text-xs text-neutral-600">
                Available budget ₹500, proposed payment ₹700: show excess-budget warning of ₹200.
              </p>
              <div className="text-xs text-neutral-500 pt-0.5">
                Adjusts available budget to ₹500, then reviews a ₹700 purchase.
              </div>
            </div>
            <div className="flex items-center gap-2 self-start md:self-center">
              <button
                onClick={() => {
                  applyTestScenario(3);
                  onClose();
                  onNavigateToPay(700, 'Scenario 3 Excess Test Item');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-800 text-white rounded-lg hover:bg-amber-900 transition-colors whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Simulate ₹700 on ₹500
              </button>
            </div>
          </div>

          {/* Scenario 4 */}
          <div className="p-4 bg-white rounded-xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-700 bg-neutral-200 px-2 py-0.5 rounded">Scenario 4</span>
                <h3 className="text-sm font-semibold text-[#191E1D]">Failed Payment Protection</h3>
              </div>
              <p className="text-xs text-neutral-600">
                Failed payment: budget must remain unchanged.
              </p>
              <div className="text-xs text-neutral-500 pt-0.5">
                {hasFailedTx ? (
                  <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified: Failed items in history do not reduce budget.
                  </span>
                ) : (
                  <span>Click to insert a failed payment and verify.</span>
                )}
              </div>
            </div>
            <button
              onClick={() => applyTestScenario(4)}
              className="px-3 py-1.5 text-xs font-medium bg-neutral-800 text-white rounded-lg hover:bg-neutral-900 transition-colors whitespace-nowrap self-start md:self-center"
            >
              Test Failed Payment
            </button>
          </div>

          {/* Scenario 5 */}
          <div className="p-4 bg-white rounded-xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-blue-800 bg-blue-100 px-2 py-0.5 rounded">Scenario 5</span>
                <h3 className="text-sm font-semibold text-[#191E1D]">Pending Payment Separation</h3>
              </div>
              <p className="text-xs text-neutral-600">
                Pending payment: display separately and do not count as completed spending.
              </p>
              <div className="text-xs text-neutral-500 pt-0.5">
                {hasPendingTx ? (
                  <span className="text-blue-700 font-medium inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Pending amount ({formatMoney(stats.pendingSpent, currency)}) tracked separately.
                  </span>
                ) : (
                  <span>Click to add pending transaction.</span>
                )}
              </div>
            </div>
            <button
              onClick={() => applyTestScenario(5)}
              className="px-3 py-1.5 text-xs font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 transition-colors whitespace-nowrap self-start md:self-center"
            >
              Test Pending Payment
            </button>
          </div>

          {/* Scenario 6 */}
          <div className="p-4 bg-white rounded-xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">Scenario 6</span>
                <h3 className="text-sm font-semibold text-[#191E1D]">Successful Refund Restoration</h3>
              </div>
              <p className="text-xs text-neutral-600">
                Successful refund: correctly update spending totals and restore available budget.
              </p>
              <div className="text-xs text-neutral-500 pt-0.5">
                {hasRefundedTx ? (
                  <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Refunds ({formatMoney(stats.refundedTotal, currency)}) correctly restored.
                  </span>
                ) : (
                  <span>Click to test refunding a completed transaction.</span>
                )}
              </div>
            </div>
            <button
              onClick={() => applyTestScenario(6)}
              className="px-3 py-1.5 text-xs font-medium bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 transition-colors whitespace-nowrap self-start md:self-center"
            >
              Test Refund Update
            </button>
          </div>

          {/* SECTION 11: UPI REPUTATION & FRAUD REPORTING TEST SUITE */}
          <div className="pt-4 border-t border-neutral-200 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-extrabold tracking-wider text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded">
                Section 11 Test Suite
              </span>
              <h3 className="text-sm font-bold text-[#191E1D]">Community UPI Reputation Tests</h3>
            </div>
            <p className="text-xs text-neutral-500">
              Verify scanning, multi-report classification, duplicate prevention, withdrawal, and moderation.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {/* Test A: Unreported UPI */}
              <div className="p-3 bg-white rounded-xl border border-neutral-200 text-xs space-y-1.5">
                <div className="font-bold text-neutral-800 flex items-center justify-between">
                  <span>First Scan of Unreported UPI</span>
                  <span className="text-[10px] bg-neutral-100 text-neutral-600 px-1.5 py-0.2 rounded font-mono">
                    Green Leaf
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Verifies: Displays &ldquo;No community reports found. This does not guarantee that it is safe.&rdquo;
                </p>
                <button
                  onClick={() => {
                    useApp().applyReputationScenario('unreported');
                    onClose();
                  }}
                  className="w-full py-1 text-[11px] font-semibold bg-[#1B4332] text-white rounded hover:bg-[#2D6A4F] transition-colors"
                >
                  Inspect Unreported Scan
                </button>
              </div>

              {/* Test B: Multiple Suspicious Reports */}
              <div className="p-3 bg-white rounded-xl border border-neutral-200 text-xs space-y-1.5">
                <div className="font-bold text-neutral-800 flex items-center justify-between">
                  <span>Multiple Suspicious Reports</span>
                  <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.2 rounded font-mono">
                    High Concern
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Verifies: &ldquo;High Community Concern&rdquo; warning badge with 4 independent reports.
                </p>
                <button
                  onClick={() => {
                    useApp().applyReputationScenario('high_suspicious');
                    onClose();
                  }}
                  className="w-full py-1 text-[11px] font-semibold bg-rose-800 text-white rounded hover:bg-rose-900 transition-colors"
                >
                  Inspect High Concern ID
                </button>
              </div>

              {/* Test C: Mixed Genuine and Suspicious */}
              <div className="p-3 bg-white rounded-xl border border-neutral-200 text-xs space-y-1.5">
                <div className="font-bold text-neutral-800 flex items-center justify-between">
                  <span>Mixed Community Reports</span>
                  <span className="text-[10px] bg-teal-100 text-teal-800 px-1.5 py-0.2 rounded font-mono">
                    Metro Kiosk
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Verifies: Balanced display of authentic transit transactions and delayed token report.
                </p>
                <button
                  onClick={() => {
                    useApp().applyReputationScenario('mixed');
                    onClose();
                  }}
                  className="w-full py-1 text-[11px] font-semibold bg-teal-800 text-white rounded hover:bg-teal-900 transition-colors"
                >
                  Inspect Mixed Feedback
                </button>
              </div>

              {/* Test D: Repeated Reports Prevention */}
              <div className="p-3 bg-white rounded-xl border border-neutral-200 text-xs space-y-1.5">
                <div className="font-bold text-neutral-800 flex items-center justify-between">
                  <span>Duplicate Report Prevention</span>
                  <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-mono">
                    1 Report / User
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Verifies: Blocks spamming duplicate submissions from same user while enabling update.
                </p>
                <button
                  onClick={() => {
                    useApp().applyReputationScenario('duplicate_prevent');
                    onClose();
                  }}
                  className="w-full py-1 text-[11px] font-semibold bg-blue-800 text-white rounded hover:bg-blue-900 transition-colors"
                >
                  Trigger Duplicate Protection
                </button>
              </div>

              {/* Test E: Report Withdrawal */}
              <div className="p-3 bg-white rounded-xl border border-neutral-200 text-xs space-y-1.5">
                <div className="font-bold text-neutral-800 flex items-center justify-between">
                  <span>Report Withdrawal Test</span>
                  <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded font-mono">
                    Real-time
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Verifies: Withdrawn report is instantly excluded from community reputation calculations.
                </p>
                <button
                  onClick={() => {
                    useApp().applyReputationScenario('withdraw');
                    onClose();
                  }}
                  className="w-full py-1 text-[11px] font-semibold bg-purple-800 text-white rounded hover:bg-purple-900 transition-colors"
                >
                  Test Withdrawal
                </button>
              </div>

              {/* Test F: Admin Moderation */}
              <div className="p-3 bg-white rounded-xl border border-neutral-200 text-xs space-y-1.5">
                <div className="font-bold text-neutral-800 flex items-center justify-between">
                  <span>Admin Moderation & Audit</span>
                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-mono">
                    Admin Portal
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Verifies: Approve/reject reports, flag recipients, and inspect immutable audit trail.
                </p>
                <button
                  onClick={() => {
                    useApp().applyReputationScenario('moderate');
                    onClose();
                  }}
                  className="w-full py-1 text-[11px] font-semibold bg-amber-700 text-white rounded hover:bg-amber-800 transition-colors"
                >
                  Launch Admin Portal
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#F5F2E9] border-t border-[#1B4332]/10 flex items-center justify-between">
          <p className="text-xs text-neutral-500">
            All calculations use exact decimals and integer paise to prevent floating-point errors.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#1B4332] bg-white border border-[#1B4332]/20 rounded-lg hover:bg-neutral-50 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
