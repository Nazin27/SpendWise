import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  Layers,
  ShieldCheck,
  History,
  TrendingUp,
  User,
  Sparkles,
  Wallet,
  Menu,
  X,
  QrCode,
  ShieldAlert,
} from 'lucide-react';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenScenarioModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  onOpenScenarioModal,
}) => {
  const { currentUser, triggeredAlerts } = useApp();
  const unreadAlertsCount = triggeredAlerts.filter(a => !a.isRead).length;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'budgets', label: 'Budgets', icon: Layers },
    { id: 'pay', label: 'Payment Awareness', icon: ShieldCheck, isPrimary: true },
    { id: 'reputation', label: 'QR Safety & Reputation', icon: QrCode },
    { id: 'transactions', label: 'History', icon: History },
    { id: 'insights', label: 'Insights', icon: TrendingUp },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <>
      {/* DESKTOP SIDEBAR NAVIGATION */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#1B4332] text-white shrink-0 h-screen sticky top-0 border-r border-[#1B4332]/20 z-30">
        {/* Brand Lockup */}
        <div className="p-6 border-b border-white/10 space-y-1">
          <button
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-9 h-9 rounded-xl bg-white text-[#1B4332] flex items-center justify-center font-black shadow-xs group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5 text-[#1B4332]" />
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
                <span>CashMind</span>
              </div>
              <p className="text-[11px] text-[#D8F3DC]/80 font-medium">
                Pay digitally. Spend consciously.
              </p>
            </div>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            if (item.isPrimary) {
              return (
                <div key={item.id} className="pt-2 pb-2">
                  <button
                    onClick={() => onNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-semibold text-xs transition-all shadow-xs ${
                      isActive
                        ? 'bg-white text-[#1B4332]'
                        : 'bg-[#2D6A4F] text-white hover:bg-[#387e60]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-[#74C69D]" />
                    <span className="truncate">{item.label}</span>
                    <span className="ml-auto text-[9px] uppercase tracking-wider font-bold bg-[#1B4332]/40 text-[#D8F3DC] px-1.5 py-0.5 rounded">
                      Pay
                    </span>
                  </button>
                </div>
              );
            }

            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-white/15 text-white font-semibold'
                    : 'text-[#D8F3DC]/80 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#74C69D]' : 'text-[#D8F3DC]/60'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Test Scenario Lab & User status in sidebar footer */}
        <div className="p-4 border-t border-white/10 space-y-3">
          <button
            onClick={onOpenScenarioModal}
            className="w-full flex items-center justify-between px-3 py-2 bg-white/10 hover:bg-white/15 rounded-xl text-xs text-[#D8F3DC] font-medium transition-colors"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#74C69D]" />
              <span>Test Scenarios Lab</span>
            </div>
            <span className="text-[10px] bg-white/20 text-white px-1.5 py-0.2 rounded font-mono">
              6 Tests
            </span>
          </button>

          {/* User mini profile */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-white/15 text-white flex items-center justify-center font-bold text-xs shrink-0">
                {currentUser?.name?.[0] || 'D'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {currentUser?.name || 'Demo User'}
                </div>
                <div className="text-[10px] text-[#D8F3DC]/60 truncate">
                  {currentUser?.isDemo ? 'Demo Mode Active' : currentUser?.email}
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* TOP BAR FOR MOBILE & TABLET (AND DESKTOP HEADER) */}
      <header className="lg:hidden sticky top-0 z-40 bg-[#1B4332] text-white px-4 py-3 flex items-center justify-between border-b border-[#1B4332]/30 shadow-xs">
        <button
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-2"
        >
          <div className="w-7 h-7 rounded-lg bg-white text-[#1B4332] flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-[#1B4332]" />
          </div>
          <span className="font-bold text-base tracking-tight text-white">CashMind</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenScenarioModal}
            className="px-2.5 py-1 text-[11px] font-semibold bg-white/15 text-[#D8F3DC] hover:text-white rounded-lg flex items-center gap-1 transition-colors"
          >
            <Sparkles className="w-3 h-3 text-[#74C69D]" />
            <span>Test Lab</span>
          </button>

          <button
            onClick={() => onNavigate('pay')}
            className="px-3 py-1.5 text-xs font-bold bg-[#74C69D] text-[#1B4332] rounded-lg shadow-xs"
          >
            Check Pay
          </button>
        </div>
      </header>

      {/* BOTTOM MOBILE NAVIGATION (Section 11) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-neutral-200 px-2 py-1.5 flex items-center justify-around shadow-lg safe-bottom">
        <button
          onClick={() => onNavigate('dashboard')}
          className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition-colors ${
            currentView === 'dashboard' ? 'text-[#1B4332] font-bold' : 'text-neutral-500'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 mb-0.5" />
          <span>Home</span>
        </button>

        <button
          onClick={() => onNavigate('budgets')}
          className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition-colors ${
            currentView === 'budgets' ? 'text-[#1B4332] font-bold' : 'text-neutral-500'
          }`}
        >
          <Layers className="w-4 h-4 mb-0.5" />
          <span>Budgets</span>
        </button>

        {/* Central Prominent Pay Button */}
        <button
          onClick={() => onNavigate('pay')}
          className="flex flex-col items-center -mt-5"
        >
          <div className="w-12 h-12 rounded-full bg-[#1B4332] text-white flex items-center justify-center shadow-md border-2 border-white">
            <ShieldCheck className="w-6 h-6 text-[#74C69D]" />
          </div>
          <span className="text-[10px] font-bold text-[#1B4332] mt-0.5">Pay</span>
        </button>

        <button
          onClick={() => onNavigate('reputation')}
          className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition-colors ${
            currentView === 'reputation' ? 'text-[#1B4332] font-bold' : 'text-neutral-500'
          }`}
        >
          <QrCode className="w-4 h-4 mb-0.5" />
          <span>QR Safety</span>
        </button>

        <button
          onClick={() => onNavigate('transactions')}
          className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition-colors ${
            currentView === 'transactions' ? 'text-[#1B4332] font-bold' : 'text-neutral-500'
          }`}
        >
          <History className="w-4 h-4 mb-0.5" />
          <span>History</span>
        </button>

        <button
          onClick={() => onNavigate('insights')}
          className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition-colors ${
            currentView === 'insights' ? 'text-[#1B4332] font-bold' : 'text-neutral-500'
          }`}
        >
          <TrendingUp className="w-4 h-4 mb-0.5" />
          <span>Insights</span>
        </button>
      </nav>
    </>
  );
};
