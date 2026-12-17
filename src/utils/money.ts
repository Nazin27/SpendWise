/**
 * Exact monetary math utilities to avoid floating-point errors.
 */

export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency = '₹'): string {
  const rounded = roundMoney(amount);
  const isNegative = rounded < 0;
  const absAmount = Math.abs(rounded);
  
  // Format with standard Indian/International grouping
  const formattedNumber = absAmount.toLocaleString('en-IN', {
    minimumFractionDigits: absAmount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });

  return `${isNegative ? '-' : ''}${currency}${formattedNumber}`;
}

export function calculateBudgetStats(budgetAmount: number, transactions: { amount: number; status: string }[]) {
  // Only successful transactions reduce the budget!
  // Pending transactions are kept separate.
  // Failed transactions are excluded.
  // Refunded transactions either offset or are handled as credits.
  
  let successfulSpent = 0;
  let pendingSpent = 0;
  let refundedTotal = 0;

  for (const t of transactions) {
    if (t.status === 'successful') {
      successfulSpent += t.amount;
    } else if (t.status === 'pending') {
      pendingSpent += t.amount;
    } else if (t.status === 'refunded') {
      refundedTotal += t.amount;
    }
  }

  const roundedSpent = roundMoney(successfulSpent);
  const availableBudget = roundMoney(budgetAmount - roundedSpent);
  const usagePercentage = budgetAmount > 0 
    ? Math.min(roundMoney((roundedSpent / budgetAmount) * 100), 999) 
    : 0;

  return {
    totalBudget: roundMoney(budgetAmount),
    totalSpent: roundedSpent,
    availableBudget,
    usagePercentage,
    pendingSpent: roundMoney(pendingSpent),
    refundedTotal: roundMoney(refundedTotal),
    isOverBudget: availableBudget < 0,
    overBudgetAmount: availableBudget < 0 ? Math.abs(availableBudget) : 0,
  };
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthDateRange(date = new Date()): { start: string; end: string } {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const format = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  return {
    start: format(firstDay),
    end: format(lastDay),
  };
}

export function getWeekDateRange(date = new Date()): { start: string; end: string } {
  const current = new Date(date);
  const day = current.getDay();
  // Set to Monday
  const diffToMonday = current.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(current.setDate(diffToMonday));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const format = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  return {
    start: `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`,
    end: `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, '0')}-${String(sunday.getDate()).padStart(2, '0')}`,
  };
}
