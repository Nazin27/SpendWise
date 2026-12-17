export type BudgetPeriodType = 'daily' | 'weekly' | 'monthly' | 'custom';

export type TransactionStatus = 'successful' | 'pending' | 'failed' | 'refunded';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  isCustom?: boolean;
}

export interface Budget {
  id: string;
  userId: string;
  name: string;
  period: BudgetPeriodType;
  amount: number; // in integer/decimal units
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  categoryLimits?: Record<string, number>;
  isDefault?: boolean;
  createdAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  budgetId: string;
  amount: number;
  categoryId: string;
  description: string;
  paymentMethod: string;
  timestamp: string; // ISO string
  status: TransactionStatus;
  notes?: string;
  refundRefId?: string;
  isSimulated?: boolean;
}

export interface BudgetAlertRule {
  id: string;
  budgetId: string;
  thresholdPct: number; // 50, 75, 90, 100, or custom
  isEnabled: boolean;
}

export interface TriggeredAlert {
  id: string;
  userId: string;
  budgetId: string;
  budgetName: string;
  thresholdPct: number;
  currentSpendingPct: number;
  totalSpent: number;
  totalBudget: number;
  timestamp: string;
  isRead: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  monthlyIncome?: number;
  isDemo?: boolean;
  isAdmin?: boolean;
}

export interface PaymentImpact {
  currentBudget: number;
  currentSpent: number;
  currentAvailable: number;
  proposedPayment: number;
  remainingAfter: number;
  currentUsagePct: number;
  newUsagePct: number;
  isExceeding: boolean;
  excessAmount: number;
  categoryImpact?: {
    categoryId: string;
    categoryName: string;
    categoryLimit?: number;
    currentSpent: number;
    newSpent: number;
    isExceedingLimit: boolean;
    excessLimitAmount: number;
  };
}

// ==========================================
// Community QR Safety & UPI Reputation Types
// ==========================================

export type ReportCategory = 'suspicious' | 'spam' | 'genuine' | 'not_sure';

export type ModerationStatus = 'approved' | 'pending_review' | 'rejected' | 'disputed';

export type ReputationCategory =
  | 'HIGH_COMMUNITY_CONCERN'
  | 'SOME_COMMUNITY_CONCERN'
  | 'MIXED_REPORTS'
  | 'NO_REPORTS_FOUND'
  | 'INSUFFICIENT_INFORMATION';

export interface CommunityReport {
  id: string;
  upiId: string;
  userId: string;
  reporterAnonId: string; // e.g. "Community Member #3912"
  category: ReportCategory;
  description?: string;
  reasonTags: string[];
  timestamp: string; // ISO string
  status: ModerationStatus;
  evidenceNote?: string;
  isWithdrawn?: boolean;
  withdrawnAt?: string;
  isDemo?: boolean;
  source?: 'demo' | 'user';
}

export interface UpiIdentity {
  upiId: string; // normalized lowercase trimmed
  payeeName?: string;
  firstSeenAt: string;
  lastScannedAt: string;
  isFlaggedByAdmin?: boolean;
  notes?: string;
  isDemo?: boolean;
}

export interface ModerationAuditLog {
  id: string;
  reportId: string;
  upiId: string;
  adminUserId: string;
  adminName: string;
  action: 'approved' | 'rejected' | 'disputed' | 'restored' | 'flagged_upi';
  reason: string;
  timestamp: string;
  previousStatus?: ModerationStatus;
}

export interface ReputationSummary {
  upiId: string;
  payeeName?: string;
  category: ReputationCategory;
  totalReports: number;
  suspiciousCount: number;
  spamCount: number;
  genuineCount: number;
  notSureCount: number;
  activeCount: number;
  recentReportDates: string[];
  topReasons: string[];
  safetyRecommendation: string;
  hasPendingModeration: boolean;
}

export interface ParsedUpiUri {
  raw: string;
  isValidUpi: boolean;
  upiId: string;
  payeeName?: string;
  amount?: number;
  currency?: string;
  transactionNote?: string;
  merchantCode?: string;
}

export type QrRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface QrRiskIndicator {
  ruleId: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
}

export interface QrRiskAssessment {
  level: QrRiskLevel;
  score: number;
  cautionAdvised: boolean;
  indicators: QrRiskIndicator[];
  summary: string;
  recommendedAction: string;
}

export interface QrFormatCheck {
  label: string;
  parameter: string;
  value: string;
  status: 'valid' | 'warning' | 'missing' | 'neutral';
  note: string;
}

export interface QrFormatValidationResult {
  isValid: boolean;
  scheme: 'upi_uri' | 'bare_upi' | 'invalid';
  checks: QrFormatCheck[];
  summary: string;
}

export interface ConfigurableRiskRule {
  id: string;
  name: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  isEnabled: boolean;
}

