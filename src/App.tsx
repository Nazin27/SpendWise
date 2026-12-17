import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { DashboardView } from './components/dashboard/DashboardView';
import { PaymentAwarenessView } from './components/payment/PaymentAwarenessView';
import { BudgetsView } from './components/budgets/BudgetsView';
import { TransactionHistoryView } from './components/transactions/TransactionHistoryView';
import { InsightsView } from './components/insights/InsightsView';
import { ProfileView } from './components/profile/ProfileView';
import { QrReputationView } from './components/reputation/QrReputationView';
import { ScenarioTesterModal } from './components/scenarios/ScenarioTesterModal';
import { ShieldCheck, Sparkles, User, Bell, QrCode } from 'lucide-react';

function MainApp() {
  const { currentUser, triggeredAlerts } = useApp();
  const [currentView, setCurrentView] = useState<'dashboard' | 'budgets' | 'pay' | 'reputation' | 'transactions' | 'insights' | 'profile'>('dashboard');
  const [isScenarioModalOpen, setIsScenarioModalOpen] = useState(false);

  // Optional navigation payloads (e.g. pre-filling payment amount for test scenarios or opening manual dialog)
  const [payInitialAmount, setPayInitialAmount] = useState<number | undefined>(undefined);
  const [payInitialDescription, setPayInitialDescription] = useState<string | undefined>(undefined);
  const [payInitialUpiId, setPayInitialUpiId] = useState<string | undefined>(undefined);
  const [historyOpenManual, setHistoryOpenManual] = useState(false);

  const handleNavigate = (view: string, payload?: any) => {
    if (view === 'pay') {
      if (payload?.amount !== undefined) {
        setPayInitialAmount(payload.amount);
      }
      if (payload?.description !== undefined) {
        setPayInitialDescription(payload.description);
      }
      if (payload?.upiId !== undefined) {
        setPayInitialUpiId(payload.upiId);
      }
    } else {
      setPayInitialAmount(undefined);
      setPayInitialDescription(undefined);
      setPayInitialUpiId(undefined);
    }

    if (view === 'transactions') {
      setHistoryOpenManual(!!payload?.openManual);
    } else {
      setHistoryOpenManual(false);
    }

    setCurrentView(view as any);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPayFromScenario = (amount?: number, description?: string, upiId?: string) => {
    setPayInitialAmount(amount);
    setPayInitialDescription(description);
    setPayInitialUpiId(upiId);
    setCurrentView('pay');
  };

  const unreadAlerts = triggeredAlerts.filter(a => !a.isRead);

  return (
    <div className="min-h-screen bg-[#FCFBF7] text-[#191E1D] flex flex-col lg:flex-row font-sans">
      {/* Navigation (Sidebar on Desktop, Mobile Bar on small screens) */}
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenScenarioModal={() => setIsScenarioModalOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Top Header Bar (One-Row Top Bar Contract) */}
        <header className="hidden lg:flex items-center justify-between px-8 py-4 bg-white/80 backdrop-blur-xs border-b border-neutral-200/80 sticky top-0 z-20">
          {/* Zone 1: Current Page Context */}
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-[#191E1D] capitalize tracking-tight">
              {currentView === 'pay'
                ? 'Payment Awareness System'
                : currentView === 'reputation'
                ? 'Community QR Safety & UPI Reputation'
                : currentView}
            </span>
            <span className="text-xs text-neutral-400">·</span>
            <span className="text-xs text-neutral-500">
              {currentUser?.isDemo ? 'Interactive Demo Mode' : `Signed in as ${currentUser?.name}`}
            </span>
          </div>

          {/* Zone 2 & 3: Actions & Profile */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsScenarioModalOpen(true)}
              className="px-3 py-1.5 text-xs font-semibold text-[#1B4332] bg-[#EBF7EE] hover:bg-[#D8F3DC] border border-[#1B4332]/20 rounded-xl transition-colors flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F]" />
              <span>Test Scenarios Lab</span>
            </button>

            {currentView !== 'pay' && (
              <button
                onClick={() => handleNavigate('pay')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#74C69D]" />
                <span>Check Pay Impact</span>
              </button>
            )}

            <button
              onClick={() => handleNavigate('profile')}
              className="p-1.5 text-neutral-600 hover:text-neutral-900 rounded-xl hover:bg-neutral-100 transition-colors flex items-center gap-2"
              title="Profile and settings"
            >
              <div className="w-7 h-7 rounded-lg bg-[#FCFBF7] border border-neutral-300 flex items-center justify-center font-bold text-xs text-[#1B4332]">
                {currentUser?.name?.[0] || 'U'}
              </div>
            </button>
          </div>
        </header>

        {/* Viewport content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-12">
          {currentView === 'dashboard' && (
            <DashboardView
              onNavigate={handleNavigate}
              onOpenScenarioModal={() => setIsScenarioModalOpen(true)}
            />
          )}

          {currentView === 'pay' && (
            <PaymentAwarenessView
              initialAmount={payInitialAmount}
              initialDescription={payInitialDescription}
              initialUpiId={payInitialUpiId}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'reputation' && (
            <QrReputationView
              onNavigateToPay={params => handleNavigate('pay', params)}
            />
          )}

          {currentView === 'budgets' && <BudgetsView />}

          {currentView === 'transactions' && (
            <TransactionHistoryView initialOpenManual={historyOpenManual} />
          )}

          {currentView === 'insights' && <InsightsView />}

          {currentView === 'profile' && <ProfileView />}
        </main>
      </div>

      {/* Scenario Tester Modal */}
      <ScenarioTesterModal
        isOpen={isScenarioModalOpen}
        onClose={() => setIsScenarioModalOpen(false)}
        onNavigateToPay={handleOpenPayFromScenario}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
