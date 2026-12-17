import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatMoney, roundMoney } from '../../utils/money';
import { CategoryIcon } from '../common/CategoryIcon';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  CreditCard,
  Sparkles,
  ArrowRight,
  TrendingDown,
  Info,
  Clock,
  SendHorizontal,
} from 'lucide-react';
import { Transaction } from '../../types';
import { predictFraud } from '../../services/fraudApi';
import type { FraudResult, TransactionType } from '../../services/fraudApi';

interface PaymentAwarenessViewProps {
  initialAmount?: number;
  initialDescription?: string;
  initialUpiId?: string;
  onNavigate: (view: string, payload?: any) => void;
}

export const PaymentAwarenessView: React.FC<PaymentAwarenessViewProps> = ({
  initialAmount,
  initialDescription,
  initialUpiId,
  onNavigate,
}) => {
  const {
    activeBudget,
    categories,
    currentUser,
    simulatePaymentImpact,
    confirmSimulatedPayment,
    getUpiReputation,
  } = useApp();

  const currency = currentUser?.currency || '₹';

  // Step state: 1 = Enter Details, 2 = Review Impact, 3 = Confirmation Completed
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form fields
  const [amountInput, setAmountInput] = useState<string>(
    initialAmount ? String(initialAmount) : ''
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    categories[0]?.id || 'food'
  );
  const [description, setDescription] = useState<string>(
    initialDescription || ''
  );
  const [upiIdInput, setUpiIdInput] = useState<string>(initialUpiId || '');
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI (Google Pay)');
  const [notes, setNotes] = useState<string>('');
  const [accountBalance, setAccountBalance] = useState('');

  const [transactionType, setTransactionType] =
    useState<TransactionType>('TRANSFER');

  const [fraudResult, setFraudResult] =
    useState<FraudResult | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [fraudError, setFraudError] = useState('');
  const [recipientVerified, setRecipientVerified] = useState(false);
  const [showPaymentApps, setShowPaymentApps] = useState(false);
  const [selectedPaymentApp, setSelectedPaymentApp] = useState('');
  const [confirmedTransaction, setConfirmedTransaction] = useState<Transaction | null>(null);

  // Presets
  const PRESET_AMOUNTS = [100, 250, 500, 1000, 2000, 5000];
  const PAYMENT_METHODS = [
    'UPI (Google Pay)',
    'UPI (PhonePe)',
    'UPI (Paytm)',
    'Credit Card',
    'Debit Card',
    'Net Banking',
    'Cash',
  ];

  // If initial props change
  useEffect(() => {
    if (initialAmount) {
      setAmountInput(String(initialAmount));
    }
    if (initialDescription) {
      setDescription(initialDescription);
    }
    if (initialUpiId) {
      setUpiIdInput(initialUpiId);
    }
  }, [initialAmount, initialDescription, initialUpiId]);

  const parsedAmount = parseFloat(amountInput) || 0;
  const impact = simulatePaymentImpact(parsedAmount, selectedCategoryId);
  const selectedCategory = categories.find(c => c.id === selectedCategoryId) || categories[0];
  const recipientReputation = upiIdInput ? getUpiReputation(upiIdInput) : null;
  const hasCommunityRisk =
    recipientReputation?.category === 'HIGH_COMMUNITY_CONCERN';

  const hasMLRisk = fraudResult?.prediction === 1;

  const isPaymentBlocked = hasCommunityRisk;

  const canConfirmPayment =
    !isPaymentBlocked &&
    !!fraudResult &&
    (
      fraudResult.prediction === 0 ||
      (hasMLRisk && recipientVerified)
    );
  const handleProceedToReview = async (e: React.FormEvent) => {
    e.preventDefault();

    if (parsedAmount <= 0 || isAnalyzing) return;

    setFraudError('');
    setFraudResult(null);
    setRecipientVerified(false);

    // Continue with available security checks
    // when account balance is unavailable.
    if (accountBalance.trim() === '') {
      setStep(2);
      return;
    }

    const balance = Number(accountBalance);

    if (!Number.isFinite(balance) || balance < 0) {
      setFraudError('Please enter a valid account balance.');
      return;
    }

    setIsAnalyzing(true);

    try {
      const result = await predictFraud(
        transactionType,
        parsedAmount,
        balance
      );

      setFraudResult(result);
      setStep(2);

    } catch (error) {
      setFraudError(
        'Unable to connect to the fraud detection server.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };
  const handleConfirmPayment = () => {
    if (parsedAmount <= 0 || !canConfirmPayment) return;

    const tx = confirmSimulatedPayment({
      amount: parsedAmount,
      categoryId: selectedCategoryId,
      description: description.trim() || `${selectedCategory?.name || 'Payment'} expense`,
      paymentMethod,
      notes: notes.trim() || 'Simulated conscious payment',
    });

    setConfirmedTransaction(tx);
    setStep(3);
  };

  const handleResetForNewPayment = () => {
    setAmountInput('');
    setDescription('');
    setNotes('');
    setConfirmedTransaction(null);
    setStep(1);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Banner & Awareness Hook */}
      <div className="bg-[#1B4332] text-white rounded-2xl p-6 md:p-8 shadow-sm relative overflow-hidden">
        const handleProceedToReview    <div className="relative z-10 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#74C69D] bg-white/10 px-2.5 py-1 rounded-md">
              Conscious Payment Engine
            </span>
            <span className="text-xs text-[#D8F3DC]/70 hidden sm:inline">
              Simulated Awareness Flow
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Payment Awareness System
          </h1>
          <p className="text-sm text-[#D8F3DC]/90 max-w-xl text-balance">
            Digital payments take seconds, but their impact stays. Take a conscious moment before money leaves your budget.
          </p>
        </div>
      </div>

      {/* Progress Steps Header */}
      <div className="grid grid-cols-3 gap-2 px-1">
        <div
          className={`py-2 px-3 rounded-lg text-xs font-medium border text-center transition-colors ${step === 1
            ? 'bg-[#1B4332] text-white border-[#1B4332]'
            : 'bg-white text-neutral-600 border-neutral-200'
            }`}
        >
          1. Enter Payment
        </div>
        <div
          className={`py-2 px-3 rounded-lg text-xs font-medium border text-center transition-colors ${step === 2
            ? 'bg-[#1B4332] text-white border-[#1B4332]'
            : 'bg-white text-neutral-600 border-neutral-200'
            }`}
        >
          2. Review Impact
        </div>
        <div
          className={`py-2 px-3 rounded-lg text-xs font-medium border text-center transition-colors ${step === 3
            ? 'bg-[#1B4332] text-white border-[#1B4332]'
            : 'bg-white text-neutral-600 border-neutral-200'
            }`}
        >
          3. Complete
        </div>
      </div>

      {/* STEP 1: ENTER PAYMENT */}
      {step === 1 && (
        <form
          onSubmit={handleProceedToReview}
          className="bg-white rounded-2xl border border-neutral-200/90 p-6 md:p-8 shadow-xs space-y-6"
        >
          {/* Amount input */}
          <div className="space-y-2">
            <label htmlFor="payment-amount" className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase">
              Payment Amount ({currency})
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-neutral-400">
                {currency}
              </span>
              <input
                id="payment-amount"
                type="number"
                step="any"
                min="1"
                required
                value={amountInput}
                onChange={e => setAmountInput(e.target.value)}
                placeholder="0.00"
                className="w-full pl-12 pr-4 py-3.5 text-2xl font-bold text-[#191E1D] bg-[#FCFBF7] border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] focus:border-transparent tabular-nums"
                autoFocus
              />
            </div>

            {/* Quick preset chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs text-neutral-500 mr-1">Quick add:</span>
              {PRESET_AMOUNTS.map(preset => (
                <button
                  type="button"
                  key={preset}
                  onClick={() => setAmountInput(String(preset))}
                  className="px-2.5 py-1 text-xs font-medium bg-[#FCFBF7] hover:bg-[#EBF7EE] text-[#1B4332] border border-neutral-200 hover:border-[#1B4332]/30 rounded-md transition-colors tabular-nums"
                >
                  +{currency}{preset}
                </button>
              ))}
            </div>
          </div>
          {/* Account Balance */}
          {/* Account Balance */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-700 uppercase">
              Account Balance (Optional)
            </label>

            <input
              type="number"
              min="0"
              step="any"
              value={accountBalance}
              onChange={(e) => setAccountBalance(e.target.value)}
              placeholder="Enter balance for enhanced fraud analysis"
              className="w-full px-4 py-3 border border-neutral-300 rounded-xl"
            />

            <p className="text-xs text-neutral-500">
              Providing your balance enables additional ML-based
              fraud analysis.
            </p>
          </div>
          {/* Transaction Type */}
          {/* Payment Purpose */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-700 uppercase">
              Who are you paying?
            </label>

            <select
              value={transactionType}
              onChange={(e) =>
                setTransactionType(e.target.value as TransactionType)
              }
              className="w-full px-4 py-3 border border-neutral-300 rounded-xl"
            >
              <option value="TRANSFER">A person</option>
              <option value="PAYMENT">A business or shop</option>
            </select>
          </div>
          {/* Spending Category */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase">
              Spending Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {categories.map(cat => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all ${isSelected
                      ? 'border-[#1B4332] bg-[#EBF7EE] text-[#1B4332] font-semibold ring-1 ring-[#1B4332]'
                      : 'border-neutral-200 bg-[#FCFBF7] text-neutral-700 hover:bg-neutral-50'
                      }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? 'bg-[#1B4332] text-white' : 'bg-neutral-200 text-neutral-600'
                        }`}
                    >
                      <CategoryIcon iconName={cat.icon} className="w-4 h-4" />
                    </div>
                    <span className="text-xs truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label htmlFor="payment-description" className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase">
              Description / Merchant
            </label>
            <input
              id="payment-description"
              type="text"
              required
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="e.g. Organic Produce Market, Coffee with Sarah, Metro Recharge"
              className="w-full px-4 py-2.5 text-sm bg-[#FCFBF7] border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] focus:border-transparent"
            />
          </div>

          {/* Payment Method */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase">
              Payment Method Label
            </label>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map(method => (
                <button
                  type="button"
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${paymentMethod === method
                    ? 'bg-[#1B4332] text-white border-[#1B4332] font-medium'
                    : 'bg-[#FCFBF7] text-neutral-700 border-neutral-200 hover:border-neutral-300'
                    }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {/* Recipient UPI ID input if UPI is selected */}
          {paymentMethod.toLowerCase().includes('upi') && (
            <div className="p-4 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="recipient-upi" className="block text-xs font-semibold text-neutral-700 uppercase">
                  Recipient UPI ID (For Community Reputation Check)
                </label>
                <button
                  type="button"
                  onClick={() => onNavigate('reputation')}
                  className="text-xs text-[#1B4332] font-semibold hover:underline flex items-center gap-1"
                >
                  <span>Scan QR / Look up</span>
                </button>
              </div>

              <input
                id="recipient-upi"
                type="text"
                value={upiIdInput}
                onChange={e => setUpiIdInput(e.target.value.trim().toLowerCase())}
                placeholder="e.g. lucky.lottery99@ybl or quick.mart@icici"
                className="w-full px-3.5 py-2 text-xs font-mono bg-white border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
              />

              {recipientReputation && (
                <div className="flex items-center justify-between text-xs pt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-neutral-500 text-[11px]">Community Status:</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${recipientReputation.category === 'HIGH_COMMUNITY_CONCERN'
                        ? 'bg-rose-100 text-rose-800'
                        : recipientReputation.category === 'SOME_COMMUNITY_CONCERN'
                          ? 'bg-amber-100 text-amber-800'
                          : recipientReputation.category === 'MIXED_REPORTS'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-neutral-100 text-neutral-700'
                        }`}
                    >
                      {recipientReputation.category.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate('reputation')}
                    className="text-[11px] text-[#1B4332] font-semibold hover:underline"
                  >
                    View {recipientReputation.totalReports} community reports →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Optional Reflection / Notes */}
          <div className="space-y-2">
            <label htmlFor="payment-notes" className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase">
              Conscious Note (Optional)
            </label>
            <input
              id="payment-notes"
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Essential grocery vs spontaneous impulse"
              className="w-full px-4 py-2 text-sm bg-[#FCFBF7] border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] focus:border-transparent"
            />
          </div>

          {/* Current Available Budget Peek */}
          <div className="p-3.5 bg-[#F5F2E9] rounded-xl flex items-center justify-between text-xs">
            <span className="text-neutral-600 font-medium">Currently Available in Active Budget:</span>
            <span className="text-[#1B4332] font-bold text-sm tabular-nums font-mono">
              {formatMoney(impact.currentAvailable, currency)}
            </span>
          </div>

          {/* Submit Action */}
          {/* Submit Action */}
          <div className="pt-2 space-y-3">

            {fraudError && (
              <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-700 text-sm">
                {fraudError}
              </div>
            )}

            <button
              type="submit"
              disabled={parsedAmount <= 0 || isAnalyzing}
              className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-[#1B4332] text-white font-semibold rounded-xl hover:bg-[#2D6A4F] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <Clock className="w-5 h-5 animate-spin" />
                  AI is analysing your transaction...
                </>
              ) : (
                <>
                  <span>Analyse & Review Payment</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

          </div>
        </form>
      )}

      {/* STEP 2: SHOW PAYMENT IMPACT BEFORE CONFIRMATION */}
      {step === 2 && (
        <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-sm overflow-hidden space-y-6 p-6 md:p-8">
          {/* Prominent Header Banner */}
          <div className="text-center space-y-2 max-w-md mx-auto">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EBF7EE] text-[#1B4332] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Mindful Pause
            </div>
            <h2 className="text-xl md:text-2xl font-bold text-[#191E1D]">
              Before you spend, take a moment to review.
            </h2>
            <p className="text-xs md:text-sm text-neutral-600">
              Check the impact of this transaction on your remaining budget for{' '}
              <strong className="text-[#191E1D]">{activeBudget?.name || 'this period'}</strong>.
            </p>
          </div>
          {!fraudResult && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-900">
              <h3 className="font-semibold">
                Fraud Assessment Incomplete
              </h3>

              <p className="text-sm mt-2">
                Account balance is unavailable. ML fraud analysis
                has not been performed. Verify the recipient
                independently before proceeding.
              </p>
            </div>
          )}
          {/* AI Fraud Detection Result */}
          {fraudResult && (
            <div
              className={`p-5 rounded-xl border space-y-3 ${fraudResult.prediction === 1
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                }`}
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6" />

                <h3 className="text-lg font-bold">
                  AI Fraud Detection
                </h3>
              </div>

              <p className="text-sm font-semibold">
                {fraudResult.prediction === 1
                  ? 'Warning: Potential Fraud Detected'
                  : 'Low Fraud Risk Detected'}
              </p>

              <p className="text-sm">
                Model Score: {fraudResult.model_score.toFixed(2)}%
              </p>

              <p className="text-sm">
                Recommendation: {fraudResult.recommendation}
              </p>

              <p className="text-xs">
                ML Model: {fraudResult.model}
              </p>

              <p className="text-xs opacity-75">
                Prototype prediction only. This result does not
                guarantee transaction safety.
              </p>
            </div>
          )}
          {/* The Core 3-Box Impact Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Box 1: Available Before */}
            <div className="p-4 rounded-xl bg-[#FCFBF7] border border-neutral-200/80 space-y-1">
              <span className="text-xs font-medium text-neutral-500 block">
                Available Budget Before
              </span>
              <div className="text-2xl font-bold text-[#191E1D] tabular-nums font-mono">
                {formatMoney(impact.currentAvailable, currency)}
              </div>
              <span className="text-xs text-neutral-400 block">
                Used: {impact.currentUsagePct}% of budget
              </span>
            </div>

            {/* Box 2: Proposed Payment */}
            <div className="p-4 rounded-xl bg-[#FFF9F5] border border-amber-200 space-y-1">
              <span className="text-xs font-medium text-amber-800 block">
                Proposed Payment
              </span>
              <div className="text-2xl font-bold text-amber-900 tabular-nums font-mono">
                -{formatMoney(impact.proposedPayment, currency)}
              </div>
              <span className="text-xs text-amber-700 block truncate">
                {description || selectedCategory.name} · {paymentMethod}
              </span>
            </div>

            {/* Box 3: Available After Payment */}
            <div
              className={`p-4 rounded-xl border space-y-1 ${impact.isExceeding
                ? 'bg-rose-50 border-rose-200 text-rose-950'
                : 'bg-[#EBF7EE] border-[#74C69D]/40 text-[#1B4332]'
                }`}
            >
              <span className="text-xs font-medium opacity-80 block">
                Available Budget After
              </span>
              <div className="text-2xl font-bold tabular-nums font-mono">
                {formatMoney(impact.remainingAfter, currency)}
              </div>
              <span className="text-xs opacity-80 block">
                New usage: {impact.newUsagePct}% of budget
              </span>
            </div>
          </div>

          {/* Visual Budget Progress Bar Comparison */}
          <div className="p-5 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-700">Projected Budget Consumption</span>
              <span className="text-neutral-500 tabular-nums">
                {impact.currentUsagePct}% → <strong className="text-[#191E1D]">{impact.newUsagePct}%</strong>
              </span>
            </div>

            {/* Dual Bar */}
            <div className="w-full h-3 bg-neutral-200 rounded-full overflow-hidden relative">
              {/* Prior spending fill */}
              <div
                className="h-full bg-[#1B4332] absolute left-0 top-0 transition-all duration-300"
                style={{ width: `${Math.min(impact.currentUsagePct, 100)}%` }}
              />
              {/* Proposed payment fill (highlighted) */}
              <div
                className={`h-full absolute top-0 transition-all duration-300 ${impact.isExceeding ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                style={{
                  left: `${Math.min(impact.currentUsagePct, 100)}%`,
                  width: `${Math.min(
                    Math.max(impact.newUsagePct - impact.currentUsagePct, 0),
                    100 - Math.min(impact.currentUsagePct, 100)
                  )}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-neutral-500">
              <span>0%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100% Budget ({formatMoney(impact.currentBudget, currency)})</span>
            </div>
          </div>

          {/* Budget Status Message */}
          <div
            className={`p-4 rounded-xl border flex items-start gap-3 ${impact.isExceeding
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
          >
            {impact.isExceeding ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-sm">
                {impact.isExceeding
                  ? `This payment exceeds your remaining budget by ${formatMoney(impact.excessAmount, currency)}.`
                  : 'Your payment is within your available budget.'}
              </div>
              <p className="leading-relaxed opacity-90">
                {impact.isExceeding
                  ? `Your current available budget is ${formatMoney(impact.currentAvailable, currency)}. Confirming this simulated payment of ${formatMoney(impact.proposedPayment, currency)} will push your budget into a ${formatMoney(impact.remainingAfter, currency)} deficit. You retain full control to decide.`
                  : `After this ${formatMoney(impact.proposedPayment, currency)} payment, you will have ${formatMoney(impact.remainingAfter, currency)} remaining in your ${activeBudget?.name || 'budget'} to allocate toward future spending.`}
              </p>
            </div>
          </div>

          {/* Category impact if limit was configured */}
          {impact.categoryImpact && (
            <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-1.5 text-xs text-amber-950">
              <div className="font-semibold flex items-center justify-between">
                <span>Category Limit Impact: {impact.categoryImpact.categoryName}</span>
                <span className="tabular-nums font-mono font-bold">
                  Limit: {formatMoney(impact.categoryImpact.categoryLimit || 0, currency)}
                </span>
              </div>
              <p>
                Category spent before: {formatMoney(impact.categoryImpact.currentSpent, currency)} → After:{' '}
                <strong>{formatMoney(impact.categoryImpact.newSpent, currency)}</strong>
              </p>
              {impact.categoryImpact.isExceedingLimit && (
                <p className="font-medium text-amber-900">
                  Note: This exceeds your designated {impact.categoryImpact.categoryName} envelope by{' '}
                  {formatMoney(impact.categoryImpact.excessLimitAmount, currency)}.
                </p>
              )}
            </div>
          )}

          {/* Community Recipient Reputation Safety Check */}
          {recipientReputation && (
            <div
              className={`p-4 rounded-xl border space-y-1.5 text-xs ${recipientReputation.category === 'HIGH_COMMUNITY_CONCERN'
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : recipientReputation.category === 'SOME_COMMUNITY_CONCERN'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : recipientReputation.category === 'MIXED_REPORTS'
                    ? 'bg-teal-50 border-teal-300 text-teal-950'
                    : 'bg-neutral-50 border-neutral-300 text-neutral-800'
                }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold">
                  {recipientReputation.category === 'HIGH_COMMUNITY_CONCERN' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[#1B4332] shrink-0" />
                  )}
                  <span>Community Recipient Reputation: {recipientReputation.category.replace(/_/g, ' ')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('reputation')}
                  className="text-[11px] font-semibold underline"
                >
                  Inspect Database ({recipientReputation.totalReports} reports)
                </button>
              </div>
              <p className="leading-relaxed opacity-90 font-mono text-[11px]">
                Target UPI: <strong>{recipientReputation.upiId}</strong>
              </p>
              <p className="leading-relaxed opacity-95">
                {recipientReputation.safetyRecommendation}
              </p>
            </div>
          )}

          {/* Conscious Reflection Prompts */}
          <div className="p-4 rounded-xl bg-[#FCFBF7] border border-neutral-200 text-xs text-neutral-600 space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-neutral-800">
              <Info className="w-3.5 h-3.5 text-[#1B4332]" />
              Conscious Decision Check:
            </div>
            <ul className="list-disc list-inside space-y-1 text-neutral-600">
              <li>Is this an essential living expense or discretionary indulgence?</li>
              <li>Will spending this leave enough buffer for upcoming bills this period?</li>
              <li>Does this purchase align with what brings you genuine long-term value?</li>
            </ul>
          </div>
          {hasMLRisk && !hasCommunityRisk && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-3">

              <h3 className="font-bold text-amber-900">
                Additional Verification Required
              </h3>

              <p className="text-sm text-amber-800">
                This transaction has an unusual pattern.
                It may still be genuine. Independently verify
                the recipient and payment purpose.
              </p>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recipientVerified}
                  onChange={(e) =>
                    setRecipientVerified(e.target.checked)
                  }
                  className="mt-1 w-4 h-4"
                />

                <span className="text-sm text-amber-900">
                  I have independently verified the recipient
                  and understand the potential risk.
                </span>
              </label>

            </div>
          )}
          {/* Payment App Selection */}
          <div className="p-5 border border-neutral-200 rounded-xl space-y-4">

            <h3 className="text-lg font-bold text-[#1B4332]">
              Continue to Payment
            </h3>

            <p className="text-sm text-neutral-600">
              Choose your preferred UPI application.
            </p>

            <button
              type="button"
              disabled={!canConfirmPayment}
              onClick={() => {
                setSelectedPaymentApp('');
                setShowPaymentApps(!showPaymentApps);
              }}
              className="w-full py-3 bg-[#1B4332] text-white rounded-xl font-semibold disabled:opacity-50"
            >
              Choose Payment App
            </button>

            {showPaymentApps && canConfirmPayment && (
              <div className="space-y-3">

                {['Google Pay', 'PhonePe', 'Paytm'].map(app => (
                  <button
                    key={app}
                    type="button"
                    onClick={() => setSelectedPaymentApp(app)}
                    className="w-full p-4 border border-neutral-300 rounded-xl text-left font-semibold hover:bg-emerald-50"
                  >
                    {app} →
                  </button>
                ))}

                {selectedPaymentApp && (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-900">

                    <p className="font-bold">
                      {selectedPaymentApp} Selected
                    </p>

                    <p>
                      Payment amount: {formatMoney(parsedAmount, currency)}
                    </p>

                    <p>
                      Recipient: {upiIdInput || 'Not specified'}
                    </p>

                    <p className="mt-2">
                      Demo mode: Live UPI integration is not enabled.
                      No money has been transferred.
                    </p>

                  </div>
                )}

              </div>
            )}

          </div>
          {/* STEP 3: USER DECISION (Confirm or Go Back) */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 rounded-xl hover:bg-neutral-50 transition-colors flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Go Back
            </button>
            <button
              type="button"
              onClick={handleConfirmPayment}
              disabled={!canConfirmPayment}
              className="w-full flex-1 py-3 px-6 text-sm font-semibold text-white bg-[#1B4332] rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShieldCheck className="w-4 h-4" />

              <span>
                {isPaymentBlocked
                  ? 'Payment Blocked - Security Risk'
                  : !fraudResult
                    ? 'Complete Fraud Assessment'
                    : hasMLRisk && !recipientVerified
                      ? 'Recipient Verification Required'
                      : 'Confirm Simulated Payment'}
              </span>

              <span className="opacity-80 font-mono tabular-nums">
                ({formatMoney(impact.proposedPayment, currency)})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: SUCCESS CONFIRMATION & REAL-TIME UPDATE */}
      {step === 3 && confirmedTransaction && (
        <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-sm p-6 md:p-8 space-y-6 text-center">
          <div className="w-16 h-16 bg-[#EBF7EE] text-[#1B4332] rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-[#2D6A4F]" />
          </div>

          <div className="space-y-1">
            <h2 className="text-xl md:text-2xl font-bold text-[#191E1D]">
              Simulated Payment Confirmed Mindfully
            </h2>
            <p className="text-xs md:text-sm text-neutral-600 max-w-md mx-auto">
              Your application state, available budget, progress bar, transaction history, and spending insights have been updated in real time.
            </p>
          </div>

          {/* Transaction Receipt Card */}
          <div className="max-w-md mx-auto p-4 bg-[#FCFBF7] rounded-xl border border-neutral-200 text-left space-y-2.5 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
              <span className="text-neutral-500">Transaction ID</span>
              <span className="font-mono text-neutral-700">{confirmedTransaction.id}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Merchant / Item</span>
              <span className="font-semibold text-neutral-800">{confirmedTransaction.description}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Amount</span>
              <span className="font-bold text-base text-[#191E1D] font-mono tabular-nums">
                {formatMoney(confirmedTransaction.amount, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Category</span>
              <span className="font-medium text-neutral-800">{selectedCategory.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Payment Method</span>
              <span className="text-neutral-700">{confirmedTransaction.paymentMethod}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-neutral-200">
              <span className="text-neutral-500">New Available Budget</span>
              <span className="font-bold text-sm text-[#1B4332] font-mono tabular-nums">
                {formatMoney(impact.remainingAfter, currency)}
              </span>
            </div>
          </div>

          {/* Next Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={handleResetForNewPayment}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-[#1B4332] bg-[#EBF7EE] border border-[#1B4332]/20 rounded-xl hover:bg-[#D8F3DC] transition-colors"
            >
              Simulate Another Payment
            </button>
            <button
              onClick={() => onNavigate('dashboard')}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-white bg-[#1B4332] rounded-xl hover:bg-[#2D6A4F] transition-colors"
            >
              Go to Dashboard
            </button>
            <button
              onClick={() => onNavigate('transactions')}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 rounded-xl hover:bg-neutral-50 transition-colors"
            >
              View in History
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
