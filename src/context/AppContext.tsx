import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  Budget,
  BudgetAlertRule,
  Category,
  PaymentImpact,
  Transaction,
  TransactionStatus,
  TriggeredAlert,
  User,
  BudgetPeriodType,
  UpiIdentity,
  CommunityReport,
  ModerationAuditLog,
  ReputationSummary,
  ReportCategory,
  ModerationStatus,
  ConfigurableRiskRule,
} from '../types';
import {
  DEFAULT_CATEGORIES,
  DEMO_USER,
  getInitialDemoData,
  INITIAL_UPI_IDENTITIES,
  INITIAL_COMMUNITY_REPORTS,
  INITIAL_MODERATION_LOGS,
} from '../data/initialData';
import { calculateBudgetStats, roundMoney, formatMoney } from '../utils/money';
import { calculateUpiReputation, normalizeUpiId } from '../utils/upi';
import { DEFAULT_RISK_RULES } from '../utils/qrRiskAssessment';

interface AppContextType {
  currentUser: User | null;
  users: User[];
  login: (email: string, name?: string) => void;
  signUp: (name: string, email: string, currency?: string) => void;
  enterDemoMode: () => void;
  logout: () => void;
  updateProfile: (updates: Partial<User>) => void;
  
  budgets: Budget[];
  activeBudget: Budget | null;
  setActiveBudgetId: (id: string) => void;
  createBudget: (data: Omit<Budget, 'id' | 'userId' | 'createdAt'>) => Budget;
  updateBudget: (id: string, updates: Partial<Budget>) => void;
  deleteBudget: (id: string) => void;

  categories: Category[];
  addCustomCategory: (name: string, icon: string, color: string) => Category;

  transactions: Transaction[];
  filteredTransactions: Transaction[];
  activeBudgetTransactions: Transaction[];
  addManualTransaction: (data: {
    amount: number;
    categoryId: string;
    description: string;
    paymentMethod: string;
    status: TransactionStatus;
    timestamp?: string;
    notes?: string;
  }) => Transaction;
  updateTransactionStatus: (id: string, status: TransactionStatus) => void;
  deleteTransaction: (id: string) => void;

  simulatePaymentImpact: (amount: number, categoryId: string) => PaymentImpact;
  confirmSimulatedPayment: (data: {
    amount: number;
    categoryId: string;
    description: string;
    paymentMethod: string;
    notes?: string;
  }) => Transaction;

  alertRules: BudgetAlertRule[];
  setAlertRules: (rules: BudgetAlertRule[]) => void;
  triggeredAlerts: TriggeredAlert[];
  markAlertAsRead: (alertId: string) => void;
  dismissAlert: (alertId: string) => void;

  // Selected period filter for dashboard views
  selectedPeriod: BudgetPeriodType;
  setSelectedPeriod: (period: BudgetPeriodType) => void;

  // Scenario quick helpers
  activeScenarioNote: string | null;
  applyTestScenario: (scenarioNumber: 1 | 2 | 3 | 4 | 5 | 6) => void;
  resetAllData: () => void;

  // ==========================================
  // Community QR Safety & UPI Reputation API
  // ==========================================
  upiIdentities: import('../types').UpiIdentity[];
  communityReports: import('../types').CommunityReport[];
  moderationLogs: import('../types').ModerationAuditLog[];
  isAdminMode: boolean;
  toggleAdminMode: (override?: boolean) => void;
  getUpiReputation: (upiId: string) => import('../types').ReputationSummary;
  getUpiReports: (upiId: string) => import('../types').CommunityReport[];
  getUserReportForUpi: (upiId: string) => import('../types').CommunityReport | undefined;
  registerScannedUpi: (upiId: string, payeeName?: string) => import('../types').UpiIdentity;
  submitCommunityReport: (params: {
    upiId: string;
    category: import('../types').ReportCategory;
    description?: string;
    reasonTags: string[];
    evidenceNote?: string;
  }) => { success: boolean; message: string; report?: import('../types').CommunityReport };
  updateUserReport: (reportId: string, updates: Partial<import('../types').CommunityReport>) => void;
  withdrawUserReport: (reportId: string) => void;
  moderateReport: (
    reportId: string,
    newStatus: import('../types').ModerationStatus,
    reason: string
  ) => void;
  flagUpiIdentity: (upiId: string, isFlagged: boolean, reason: string) => void;
  applyReputationScenario: (
    scenario:
      | 'unreported'
      | 'high_suspicious'
      | 'mixed'
      | 'duplicate_prevent'
      | 'withdraw'
      | 'moderate'
  ) => void;
  // Configurable QR Risk Rules
  riskRules: ConfigurableRiskRule[];
  toggleRiskRule: (ruleId: string) => void;
  resetRiskRules: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY_PREFIX = 'cashmind_v1_';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Current user
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}current_user`);
      return saved ? JSON.parse(saved) : DEMO_USER;
    } catch {
      return DEMO_USER;
    }
  });

  // User list
  const [users, setUsers] = useState<User[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}users`);
      return saved ? JSON.parse(saved) : [DEMO_USER];
    } catch {
      return [DEMO_USER];
    }
  });

  // Categories
  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}categories`);
      return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
    } catch {
      return DEFAULT_CATEGORIES;
    }
  });

  // Budgets
  const [budgets, setBudgets] = useState<Budget[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}budgets`);
      if (saved) return JSON.parse(saved);
      const initial = getInitialDemoData();
      return [initial.budget];
    } catch {
      return [getInitialDemoData().budget];
    }
  });

  // Active budget id
  const [activeBudgetId, setActiveBudgetId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}active_budget_id`);
      return saved || 'bgt_monthly_primary';
    } catch {
      return 'bgt_monthly_primary';
    }
  });

  // Selected period view
  const [selectedPeriod, setSelectedPeriod] = useState<BudgetPeriodType>('monthly');

  // Transactions
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}transactions`);
      if (saved) return JSON.parse(saved);
      return getInitialDemoData().transactions;
    } catch {
      return getInitialDemoData().transactions;
    }
  });

  // Alert rules
  const [alertRules, setAlertRulesState] = useState<BudgetAlertRule[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}alert_rules`);
      if (saved) return JSON.parse(saved);
      return getInitialDemoData().alertRules;
    } catch {
      return getInitialDemoData().alertRules;
    }
  });

  // Read alert IDs
  const [readAlertIds, setReadAlertIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}read_alerts`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // ==========================================
  // Community QR Safety & UPI Reputation State
  // ==========================================
  const [upiIdentities, setUpiIdentities] = useState<UpiIdentity[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}upi_identities`);
      if (saved) {
        const parsed: UpiIdentity[] = JSON.parse(saved);
        const merged = [...parsed];
        for (const initId of INITIAL_UPI_IDENTITIES) {
          if (!merged.some(m => normalizeUpiId(m.upiId) === normalizeUpiId(initId.upiId))) {
            merged.push(initId);
          }
        }
        return merged;
      }
      return INITIAL_UPI_IDENTITIES;
    } catch {
      return INITIAL_UPI_IDENTITIES;
    }
  });

  const [communityReports, setCommunityReports] = useState<CommunityReport[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}community_reports`);
      if (saved) {
        const parsed: CommunityReport[] = JSON.parse(saved);
        // Retain any real user-submitted reports
        const userSubmitted = parsed.filter(r => r.source === 'user' || r.isDemo === false);
        // Merge with current demo seed reports
        const merged = [
          ...INITIAL_COMMUNITY_REPORTS,
          ...userSubmitted.filter(u => !INITIAL_COMMUNITY_REPORTS.some(i => i.id === u.id)),
        ];
        return merged;
      }
      return INITIAL_COMMUNITY_REPORTS;
    } catch {
      return INITIAL_COMMUNITY_REPORTS;
    }
  });

  const [moderationLogs, setModerationLogs] = useState<ModerationAuditLog[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}moderation_logs`);
      if (saved) return JSON.parse(saved);
      return INITIAL_MODERATION_LOGS;
    } catch {
      return INITIAL_MODERATION_LOGS;
    }
  });

  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}is_admin_mode`);
      return saved === 'true';
    } catch {
      return false;
    }
  });

  const [activeScenarioNote, setActiveScenarioNote] = useState<string | null>(null);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}current_user`, JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}users`, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}categories`, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}budgets`, JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}active_budget_id`, activeBudgetId);
  }, [activeBudgetId]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}transactions`, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}alert_rules`, JSON.stringify(alertRules));
  }, [alertRules]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}read_alerts`, JSON.stringify(readAlertIds));
  }, [readAlertIds]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}upi_identities`, JSON.stringify(upiIdentities));
  }, [upiIdentities]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}community_reports`, JSON.stringify(communityReports));
  }, [communityReports]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}moderation_logs`, JSON.stringify(moderationLogs));
  }, [moderationLogs]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}is_admin_mode`, String(isAdminMode));
  }, [isAdminMode]);

  // Configurable QR Risk Rules
  const [riskRules, setRiskRules] = useState<ConfigurableRiskRule[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}risk_rules`);
      if (saved) return JSON.parse(saved);
      return DEFAULT_RISK_RULES;
    } catch {
      return DEFAULT_RISK_RULES;
    }
  });

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}risk_rules`, JSON.stringify(riskRules));
  }, [riskRules]);

  const toggleRiskRule = (ruleId: string) => {
    setRiskRules(prev =>
      prev.map(r => (r.id === ruleId ? { ...r, isEnabled: !r.isEnabled } : r))
    );
  };

  const resetRiskRules = () => {
    setRiskRules(DEFAULT_RISK_RULES);
  };

  // Active budget reference
  const activeBudget = useMemo(() => {
    const userBudgets = budgets.filter(b => !currentUser || b.userId === currentUser.id);
    const found = userBudgets.find(b => b.id === activeBudgetId);
    return found || userBudgets[0] || null;
  }, [budgets, activeBudgetId, currentUser]);

  // User-scoped transactions
  const userTransactions = useMemo(() => {
    if (!currentUser) return [];
    return transactions.filter(t => t.userId === currentUser.id);
  }, [transactions, currentUser]);

  // Active budget transactions
  const activeBudgetTransactions = useMemo(() => {
    if (!activeBudget) return [];
    return userTransactions.filter(t => t.budgetId === activeBudget.id);
  }, [userTransactions, activeBudget]);

  // Calculate triggered alerts
  const triggeredAlerts = useMemo(() => {
    if (!activeBudget) return [];
    const stats = calculateBudgetStats(activeBudget.amount, activeBudgetTransactions);
    const usagePct = stats.usagePercentage;
    const rules = alertRules.filter(r => r.budgetId === activeBudget.id && r.isEnabled);

    const alerts: TriggeredAlert[] = [];
    for (const rule of rules) {
      if (usagePct >= rule.thresholdPct) {
        const id = `alert_${activeBudget.id}_${rule.thresholdPct}`;
        alerts.push({
          id,
          userId: activeBudget.userId,
          budgetId: activeBudget.id,
          budgetName: activeBudget.name,
          thresholdPct: rule.thresholdPct,
          currentSpendingPct: usagePct,
          totalSpent: stats.totalSpent,
          totalBudget: stats.totalBudget,
          timestamp: new Date().toISOString(),
          isRead: readAlertIds.includes(id),
        });
      }
    }

    return alerts.sort((a, b) => b.thresholdPct - a.thresholdPct);
  }, [activeBudget, activeBudgetTransactions, alertRules, readAlertIds]);

  // Auth actions
  const login = (email: string, name?: string) => {
    const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      setCurrentUser(existing);
    } else {
      const newUser: User = {
        id: `usr_${Date.now()}`,
        name: name || email.split('@')[0],
        email,
        currency: '₹',
        monthlyIncome: 40000,
        isDemo: false,
      };
      setUsers(prev => [...prev, newUser]);
      setCurrentUser(newUser);

      // Create initial budget for new user
      const initial = getInitialDemoData();
      const newBudget: Budget = {
        ...initial.budget,
        id: `bgt_${Date.now()}`,
        userId: newUser.id,
        name: 'My Monthly Spending Budget',
        amount: 10000,
      };
      setBudgets(prev => [...prev, newBudget]);
      setActiveBudgetId(newBudget.id);
    }
  };

  const signUp = (name: string, email: string, currency = '₹') => {
    const newUser: User = {
      id: `usr_${Date.now()}`,
      name,
      email,
      currency,
      monthlyIncome: 45000,
      isDemo: false,
    };
    setUsers(prev => [...prev, newUser]);
    setCurrentUser(newUser);

    const initial = getInitialDemoData();
    const newBudget: Budget = {
      ...initial.budget,
      id: `bgt_${Date.now()}`,
      userId: newUser.id,
      name: 'Primary Spending Budget',
      amount: 10000,
    };
    setBudgets(prev => [...prev, newBudget]);
    setActiveBudgetId(newBudget.id);
  };

  const enterDemoMode = () => {
    setCurrentUser(DEMO_USER);
    // Ensure demo data is intact
    const demo = getInitialDemoData();
    setBudgets(prev => {
      const filtered = prev.filter(b => b.userId !== DEMO_USER.id);
      return [...filtered, demo.budget];
    });
    setTransactions(prev => {
      const filtered = prev.filter(t => t.userId !== DEMO_USER.id);
      return [...filtered, ...demo.transactions];
    });
    setActiveBudgetId(demo.budget.id);
    setActiveScenarioNote('Demo mode activated with ₹10,000 budget and ₹6,500 completed spending (₹3,500 available).');
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const updateProfile = (updates: Partial<User>) => {
    if (!currentUser) return;
    const updated = { ...currentUser, ...updates };
    setCurrentUser(updated);
    setUsers(prev => prev.map(u => (u.id === updated.id ? updated : u)));
  };

  // Budget actions
  const createBudget = (data: Omit<Budget, 'id' | 'userId' | 'createdAt'>): Budget => {
    const userId = currentUser ? currentUser.id : DEMO_USER.id;
    const newBudget: Budget = {
      ...data,
      id: `bgt_${Date.now()}`,
      userId,
      createdAt: new Date().toISOString(),
    };
    setBudgets(prev => [...prev, newBudget]);
    setActiveBudgetId(newBudget.id);
    return newBudget;
  };

  const updateBudget = (id: string, updates: Partial<Budget>) => {
    setBudgets(prev => prev.map(b => (b.id === id ? { ...b, ...updates } : b)));
  };

  const deleteBudget = (id: string) => {
    setBudgets(prev => {
      const remaining = prev.filter(b => b.id !== id);
      if (activeBudgetId === id && remaining.length > 0) {
        setActiveBudgetId(remaining[0].id);
      }
      return remaining;
    });
  };

  // Categories
  const addCustomCategory = (name: string, icon: string, color: string): Category => {
    const newCat: Category = {
      id: `cat_custom_${Date.now()}`,
      name,
      icon,
      color,
      isCustom: true,
    };
    setCategories(prev => [...prev, newCat]);
    return newCat;
  };

  // Payment Impact Simulator (STEP 2 OF PAYMENT AWARENESS)
  const simulatePaymentImpact = useCallback((amount: number, categoryId: string): PaymentImpact => {
    const budget = activeBudget || {
      id: 'temp',
      userId: 'temp',
      name: 'Default',
      period: 'monthly' as const,
      amount: 10000,
      startDate: '',
      endDate: '',
      createdAt: '',
    };

    const stats = calculateBudgetStats(budget.amount, activeBudgetTransactions);
    const currentBudget = stats.totalBudget;
    const currentSpent = stats.totalSpent;
    const currentAvailable = stats.availableBudget;
    const proposedPayment = roundMoney(amount);
    const remainingAfter = roundMoney(currentAvailable - proposedPayment);
    const isExceeding = proposedPayment > currentAvailable;
    const excessAmount = isExceeding ? roundMoney(proposedPayment - currentAvailable) : 0;

    const currentUsagePct = stats.usagePercentage;
    const newTotalSpent = roundMoney(currentSpent + proposedPayment);
    const newUsagePct = currentBudget > 0 
      ? Math.min(roundMoney((newTotalSpent / currentBudget) * 100), 999) 
      : 0;

    // Check category limit if set
    let categoryImpact: PaymentImpact['categoryImpact'] = undefined;
    const cat = categories.find(c => c.id === categoryId);
    if (cat && budget.categoryLimits && budget.categoryLimits[categoryId]) {
      const limit = budget.categoryLimits[categoryId];
      const catSpent = activeBudgetTransactions
        .filter(t => t.categoryId === categoryId && t.status === 'successful')
        .reduce((sum, t) => sum + t.amount, 0);
      const roundedCatSpent = roundMoney(catSpent);
      const newCatSpent = roundMoney(roundedCatSpent + proposedPayment);
      categoryImpact = {
        categoryId,
        categoryName: cat.name,
        categoryLimit: limit,
        currentSpent: roundedCatSpent,
        newSpent: newCatSpent,
        isExceedingLimit: newCatSpent > limit,
        excessLimitAmount: newCatSpent > limit ? roundMoney(newCatSpent - limit) : 0,
      };
    }

    return {
      currentBudget,
      currentSpent,
      currentAvailable,
      proposedPayment,
      remainingAfter,
      currentUsagePct,
      newUsagePct,
      isExceeding,
      excessAmount,
      categoryImpact,
    };
  }, [activeBudget, activeBudgetTransactions, categories]);

  // Confirm Simulated Payment (STEP 3 & 4 OF PAYMENT AWARENESS)
  const confirmSimulatedPayment = (data: {
    amount: number;
    categoryId: string;
    description: string;
    paymentMethod: string;
    notes?: string;
  }): Transaction => {
    const userId = currentUser ? currentUser.id : DEMO_USER.id;
    const budgetId = activeBudget ? activeBudget.id : 'bgt_monthly_primary';

    const newTx: Transaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      userId,
      budgetId,
      amount: roundMoney(data.amount),
      categoryId: data.categoryId,
      description: data.description,
      paymentMethod: data.paymentMethod,
      timestamp: new Date().toISOString(),
      status: 'successful',
      notes: data.notes || 'Simulated conscious payment',
      isSimulated: true,
    };

    setTransactions(prev => [newTx, ...prev]);
    return newTx;
  };

  // Manual Transaction entry
  const addManualTransaction = (data: {
    amount: number;
    categoryId: string;
    description: string;
    paymentMethod: string;
    status: TransactionStatus;
    timestamp?: string;
    notes?: string;
  }): Transaction => {
    const userId = currentUser ? currentUser.id : DEMO_USER.id;
    const budgetId = activeBudget ? activeBudget.id : 'bgt_monthly_primary';

    const newTx: Transaction = {
      id: `tx_manual_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId,
      budgetId,
      amount: roundMoney(data.amount),
      categoryId: data.categoryId,
      description: data.description,
      paymentMethod: data.paymentMethod,
      timestamp: data.timestamp || new Date().toISOString(),
      status: data.status,
      notes: data.notes,
      isSimulated: false,
    };

    setTransactions(prev => [newTx, ...prev]);
    return newTx;
  };

  const updateTransactionStatus = (id: string, status: TransactionStatus) => {
    setTransactions(prev =>
      prev.map(t => (t.id === id ? { ...t, status } : t))
    );
  };

  const deleteTransaction = (id: string) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  // Alert management
  const setAlertRules = (rules: BudgetAlertRule[]) => {
    setAlertRulesState(rules);
  };

  const markAlertAsRead = (alertId: string) => {
    setReadAlertIds(prev => (prev.includes(alertId) ? prev : [...prev, alertId]));
  };

  const dismissAlert = (alertId: string) => {
    markAlertAsRead(alertId);
  };

  // Reset all data to initial seed
  const resetAllData = () => {
    const demo = getInitialDemoData();
    setCurrentUser(DEMO_USER);
    setBudgets([demo.budget]);
    setActiveBudgetId(demo.budget.id);
    setTransactions(demo.transactions);
    setAlertRulesState(demo.alertRules);
    setReadAlertIds([]);
    setCategories(DEFAULT_CATEGORIES);
    setUpiIdentities(INITIAL_UPI_IDENTITIES);
    setCommunityReports(INITIAL_COMMUNITY_REPORTS);
    setModerationLogs(INITIAL_MODERATION_LOGS);
    setIsAdminMode(false);
    setActiveScenarioNote('Data restored to initial state: ₹10,000 budget, ₹6,500 spending (₹3,500 available) and verified UPI community database.');
  };

  // ==========================================
  // Community QR Safety & UPI Reputation Methods
  // ==========================================
  const toggleAdminMode = (override?: boolean) => {
    setIsAdminMode(prev => (typeof override === 'boolean' ? override : !prev));
  };

  const getUpiReputation = useCallback((upiId: string): ReputationSummary => {
    const normalized = normalizeUpiId(upiId);
    const identity = upiIdentities.find(i => normalizeUpiId(i.upiId) === normalized);
    const summary = calculateUpiReputation(
      normalized,
      communityReports,
      identity?.isFlaggedByAdmin || false
    );
    if (identity?.payeeName) {
      summary.payeeName = identity.payeeName;
    }
    return summary;
  }, [upiIdentities, communityReports]);

  const getUpiReports = useCallback((upiId: string): CommunityReport[] => {
    const normalized = normalizeUpiId(upiId);
    return communityReports.filter(r => normalizeUpiId(r.upiId) === normalized);
  }, [communityReports]);

  const getUserReportForUpi = useCallback((upiId: string): CommunityReport | undefined => {
    const normalized = normalizeUpiId(upiId);
    const uid = currentUser ? currentUser.id : DEMO_USER.id;
    return communityReports.find(
      r => normalizeUpiId(r.upiId) === normalized && r.userId === uid && !r.isWithdrawn
    );
  }, [communityReports, currentUser]);

  const registerScannedUpi = (upiId: string, payeeName?: string): UpiIdentity => {
    const normalized = normalizeUpiId(upiId);
    const nowIso = new Date().toISOString();
    const existing = upiIdentities.find(i => normalizeUpiId(i.upiId) === normalized);

    if (existing) {
      const updated: UpiIdentity = {
        ...existing,
        lastScannedAt: nowIso,
        payeeName: payeeName || existing.payeeName,
      };
      setUpiIdentities(prev =>
        prev.map(i => (normalizeUpiId(i.upiId) === normalized ? updated : i))
      );
      return updated;
    } else {
      const newIdentity: UpiIdentity = {
        upiId: normalized,
        payeeName,
        firstSeenAt: nowIso,
        lastScannedAt: nowIso,
        isFlaggedByAdmin: false,
      };
      setUpiIdentities(prev => [newIdentity, ...prev]);
      return newIdentity;
    }
  };

  const submitCommunityReport = (params: {
    upiId: string;
    category: ReportCategory;
    description?: string;
    reasonTags: string[];
    evidenceNote?: string;
  }): { success: boolean; message: string; report?: CommunityReport } => {
    const normalized = normalizeUpiId(params.upiId);
    const uid = currentUser ? currentUser.id : DEMO_USER.id;

    // Check duplicate report within current period
    const existingActive = communityReports.find(
      r => normalizeUpiId(r.upiId) === normalized && r.userId === uid && !r.isWithdrawn
    );

    if (existingActive) {
      return {
        success: false,
        message: 'You have already submitted an active report for this UPI ID. You can update or withdraw your existing report below.',
        report: existingActive,
      };
    }

    // Generate anonymous display identifier that protects user privacy (e.g. Community Member #4812)
    // Create simple numeric hash from userId + timestamp
    const randNum = Math.floor(1000 + Math.random() * 9000);
    const anonId = `Community Member #${randNum}`;

    const newReport: CommunityReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      upiId: normalized,
      userId: uid,
      reporterAnonId: anonId,
      category: params.category,
      description: params.description?.trim(),
      reasonTags: params.reasonTags || [],
      timestamp: new Date().toISOString(),
      status: 'approved', // Active in community view
      evidenceNote: params.evidenceNote?.trim(),
      isWithdrawn: false,
      isDemo: false,
      source: 'user',
    };

    setCommunityReports(prev => [newReport, ...prev]);

    // Ensure identity exists
    registerScannedUpi(normalized);

    return {
      success: true,
      message: 'Your report was safely submitted. Thank you for protecting the community.',
      report: newReport,
    };
  };

  const updateUserReport = (reportId: string, updates: Partial<CommunityReport>) => {
    setCommunityReports(prev =>
      prev.map(r => (r.id === reportId ? { ...r, ...updates, timestamp: new Date().toISOString() } : r))
    );
  };

  const withdrawUserReport = (reportId: string) => {
    setCommunityReports(prev =>
      prev.map(r =>
        r.id === reportId
          ? { ...r, isWithdrawn: true, withdrawnAt: new Date().toISOString() }
          : r
      )
    );
  };

  const moderateReport = (
    reportId: string,
    newStatus: ModerationStatus,
    reason: string
  ) => {
    const report = communityReports.find(r => r.id === reportId);
    if (!report) return;

    const previousStatus = report.status;
    const nowIso = new Date().toISOString();

    setCommunityReports(prev =>
      prev.map(r => (r.id === reportId ? { ...r, status: newStatus } : r))
    );

    const log: ModerationAuditLog = {
      id: `mod_log_${Date.now()}`,
      reportId,
      upiId: report.upiId,
      adminUserId: currentUser?.id || 'admin_user',
      adminName: currentUser?.name || 'Administrator',
      action: newStatus === 'approved' ? 'approved' : newStatus === 'rejected' ? 'rejected' : 'disputed',
      reason: reason.trim() || 'Reviewed by moderator',
      timestamp: nowIso,
      previousStatus,
    };

    setModerationLogs(prev => [log, ...prev]);
  };

  const flagUpiIdentity = (upiId: string, isFlagged: boolean, reason: string) => {
    const normalized = normalizeUpiId(upiId);
    setUpiIdentities(prev =>
      prev.map(i =>
        normalizeUpiId(i.upiId) === normalized ? { ...i, isFlaggedByAdmin: isFlagged } : i
      )
    );

    const log: ModerationAuditLog = {
      id: `mod_log_${Date.now()}`,
      reportId: 'system_identity_flag',
      upiId: normalized,
      adminUserId: currentUser?.id || 'admin_user',
      adminName: currentUser?.name || 'Administrator',
      action: 'flagged_upi',
      reason: reason.trim() || (isFlagged ? 'Flagged as high community risk' : 'Removed community flag'),
      timestamp: new Date().toISOString(),
    };

    setModerationLogs(prev => [log, ...prev]);
  };

  const applyReputationScenario = (
    scenario:
      | 'unreported'
      | 'high_suspicious'
      | 'mixed'
      | 'duplicate_prevent'
      | 'withdraw'
      | 'moderate'
  ) => {
    switch (scenario) {
      case 'unreported':
        setActiveScenarioNote('Tested Unreported UPI: Scanned Green Leaf Organics (unreported.organicmarket@hdfc). Result: "No community reports found. This does not guarantee that it is safe."');
        break;
      case 'high_suspicious':
        setActiveScenarioNote('Tested High Suspicious UPI: Scanned Lucky Instant Prize Claim (lucky.lottery99@ybl). Result: "High Community Concern" with 4 independent fraud reports.');
        break;
      case 'mixed':
        setActiveScenarioNote('Tested Mixed Reports UPI: Scanned City Metro Fast Transit (metro.fastpass@icici). Result: "Mixed Reports" with genuine transactions and delayed token report.');
        break;
      case 'duplicate_prevent': {
        const uid = currentUser ? currentUser.id : DEMO_USER.id;
        const exists = communityReports.some(
          r => r.upiId === 'freshbites.cafe@oksbi' && r.userId === uid && !r.isWithdrawn
        );
        if (!exists) {
          const testRep: CommunityReport = {
            id: `rep_dup_test_${Date.now()}`,
            upiId: 'freshbites.cafe@oksbi',
            userId: uid,
            reporterAnonId: 'Community Member #9123',
            category: 'suspicious',
            description: 'Test report to demonstrate duplicate prevention within the reporting period.',
            reasonTags: ['Test Duplicate Check'],
            timestamp: new Date().toISOString(),
            status: 'approved',
            isWithdrawn: false,
          };
          setCommunityReports(prev => [testRep, ...prev]);
        }
        setActiveScenarioNote('Tested Duplicate Prevention: Active report logged for freshbites.cafe@oksbi. Attempting another report will safeguard against spamming.');
        break;
      }
      case 'withdraw': {
        const repToWithdraw = communityReports.find(r => r.upiId === 'freshbites.cafe@oksbi' && !r.isWithdrawn);
        if (repToWithdraw) {
          withdrawUserReport(repToWithdraw.id);
          setActiveScenarioNote(`Tested Report Withdrawal: Report ${repToWithdraw.id} withdrawn. Reputation recalculates immediately without it.`);
        } else {
          setActiveScenarioNote('Tested Report Withdrawal: No active report on freshbites.cafe@oksbi to withdraw. Try submitting one first!');
        }
        break;
      }
      case 'moderate': {
        setIsAdminMode(true);
        setActiveScenarioNote('Admin Moderation Mode Enabled: Review reports, mark as reviewed, reject abusive claims, and audit moderation logs in real time.');
        break;
      }
    }
  };

  // Test scenarios quick presets matching prompt requirements
  const applyTestScenario = (scenarioNumber: 1 | 2 | 3 | 4 | 5 | 6) => {
    const initial = getInitialDemoData();
    const currUser = currentUser || DEMO_USER;

    switch (scenarioNumber) {
      case 1: {
        const b = { ...initial.budget, amount: 10000, userId: currUser.id };
        const txs = initial.transactions.map(t => ({ ...t, userId: currUser.id, budgetId: b.id }));
        setBudgets([b]);
        setActiveBudgetId(b.id);
        setTransactions(txs);
        setActiveScenarioNote('Scenario 1 Applied: Budget ₹10,000, Completed Spending ₹6,500 → Available is exactly ₹3,500.');
        break;
      }
      case 2: {
        const b = { ...initial.budget, amount: 10000, userId: currUser.id };
        const txs = initial.transactions.map(t => ({ ...t, userId: currUser.id, budgetId: b.id }));
        setBudgets([b]);
        setActiveBudgetId(b.id);
        setTransactions(txs);
        setActiveScenarioNote('Scenario 2 Ready: Current Available is ₹3,500. Enter a ₹500 payment in Payment Awareness to see Remaining After = ₹3,000.');
        break;
      }
      case 3: {
        const b = { ...initial.budget, amount: 7000, userId: currUser.id };
        const txs = initial.transactions.map(t => ({ ...t, userId: currUser.id, budgetId: b.id }));
        setBudgets([b]);
        setActiveBudgetId(b.id);
        setTransactions(txs);
        setActiveScenarioNote('Scenario 3 Ready: Budget adjusted to ₹7,000, Spent is ₹6,500 → Available is ₹500. A ₹700 payment will show "Exceeds remaining budget by ₹200".');
        break;
      }
      case 4: {
        const b = { ...initial.budget, amount: 10000, userId: currUser.id };
        const txs = [
          ...initial.transactions.map(t => ({ ...t, userId: currUser.id, budgetId: b.id })),
          {
            id: `tx_failed_test_${Date.now()}`,
            userId: currUser.id,
            budgetId: b.id,
            amount: 2000,
            categoryId: 'shopping',
            description: 'Failed Electronic Store Transaction (Gateway Declined)',
            paymentMethod: 'UPI / PhonePe',
            timestamp: new Date().toISOString(),
            status: 'failed' as const,
            notes: 'Test: Failed payments are excluded from spending calculations',
          },
        ];
        setBudgets([b]);
        setActiveBudgetId(b.id);
        setTransactions(txs);
        setActiveScenarioNote('Scenario 4 Applied: Added ₹2,000 failed payment. Available budget remains ₹3,500 untouched.');
        break;
      }
      case 5: {
        const b = { ...initial.budget, amount: 10000, userId: currUser.id };
        const txs = [
          ...initial.transactions.map(t => ({ ...t, userId: currUser.id, budgetId: b.id })),
          {
            id: `tx_pending_test_${Date.now()}`,
            userId: currUser.id,
            budgetId: b.id,
            amount: 850,
            categoryId: 'bills',
            description: 'Pending Water Utility Bill Authorization',
            paymentMethod: 'Net Banking',
            timestamp: new Date().toISOString(),
            status: 'pending' as const,
            notes: 'Test: Pending amounts are held separately and do not reduce completed spending',
          },
        ];
        setBudgets([b]);
        setActiveBudgetId(b.id);
        setTransactions(txs);
        setActiveScenarioNote('Scenario 5 Applied: Added ₹850 pending bill. Completed spending stays ₹6,500; pending is displayed separately.');
        break;
      }
      case 6: {
        const b = { ...initial.budget, amount: 10000, userId: currUser.id };
        const txs = initial.transactions.map((t, idx) => {
          if (idx === 1) {
            return {
              ...t,
              userId: currUser.id,
              budgetId: b.id,
              status: 'refunded' as const,
              description: 'Supermarket Supplies (Fully Refunded)',
            };
          }
          return { ...t, userId: currUser.id, budgetId: b.id };
        });
        setBudgets([b]);
        setActiveBudgetId(b.id);
        setTransactions(txs);
        setActiveScenarioNote('Scenario 6 Applied: ₹1,400 transaction marked as Refunded. Spending dropped to ₹5,100; Available increased to ₹4,900.');
        break;
      }
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        users,
        login,
        signUp,
        enterDemoMode,
        logout,
        updateProfile,
        budgets,
        activeBudget,
        setActiveBudgetId,
        createBudget,
        updateBudget,
        deleteBudget,
        categories,
        addCustomCategory,
        transactions: userTransactions,
        filteredTransactions: userTransactions,
        activeBudgetTransactions,
        addManualTransaction,
        updateTransactionStatus,
        deleteTransaction,
        simulatePaymentImpact,
        confirmSimulatedPayment,
        alertRules,
        setAlertRules,
        triggeredAlerts,
        markAlertAsRead,
        dismissAlert,
        selectedPeriod,
        setSelectedPeriod,
        activeScenarioNote,
        applyTestScenario,
        resetAllData,
        // Community QR Safety & UPI Reputation
        upiIdentities,
        communityReports,
        moderationLogs,
        isAdminMode,
        toggleAdminMode,
        getUpiReputation,
        getUpiReports,
        getUserReportForUpi,
        registerScannedUpi,
        submitCommunityReport,
        updateUserReport,
        withdrawUserReport,
        moderateReport,
        flagUpiIdentity,
        applyReputationScenario,
        riskRules,
        toggleRiskRule,
        resetRiskRules,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
