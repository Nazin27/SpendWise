import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatMoney } from '../../utils/money';
import {
  User,
  Shield,
  Download,
  RotateCcw,
  LogOut,
  Sparkles,
  KeyRound,
  CheckCircle2,
  Mail,
  Coins,
  Wallet,
  Info,
} from 'lucide-react';

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    users,
    login,
    signUp,
    enterDemoMode,
    logout,
    updateProfile,
    resetAllData,
    transactions,
    budgets,
  } = useApp();

  // Auth form modal / toggle
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'forgot' | null>(null);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');

  // Profile edit fields
  const [displayName, setDisplayName] = useState(currentUser?.name || '');
  const [currency, setCurrency] = useState(currentUser?.currency || '₹');
  const [monthlyIncome, setMonthlyIncome] = useState(
    currentUser?.monthlyIncome ? String(currentUser.monthlyIncome) : '45000'
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: displayName.trim() || 'Conscious Spender',
      currency,
      monthlyIncome: parseFloat(monthlyIncome) || 0,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleExportData = () => {
    const exportData = {
      user: currentUser,
      budgets,
      transactions,
      exportedAt: new Date().toISOString(),
      appName: 'CashMind',
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cashmind_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'signin') {
      login(authEmail, authName);
      setAuthSuccessMsg(`Logged in successfully as ${authEmail}`);
      setTimeout(() => {
        setAuthMode(null);
        setAuthSuccessMsg('');
      }, 1000);
    } else if (authMode === 'signup') {
      signUp(authName.trim() || 'New Member', authEmail, currency);
      setAuthSuccessMsg(`Account created for ${authEmail}`);
      setTimeout(() => {
        setAuthMode(null);
        setAuthSuccessMsg('');
      }, 1000);
    } else if (authMode === 'forgot') {
      setAuthSuccessMsg(`Password reset link sent to ${authEmail} (Simulated).`);
      setTimeout(() => {
        setAuthMode(null);
        setAuthSuccessMsg('');
      }, 2000);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase font-bold tracking-wider text-[#1B4332]">
            Account & Identity
          </span>
          <span className="text-xs text-neutral-400">·</span>
          <span className="text-xs text-neutral-500">Preferences & Data</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-[#191E1D] tracking-tight">
          Profile & Settings
        </h1>
      </div>

      {/* Account Status Card */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1B4332] text-white flex items-center justify-center font-bold text-xl shrink-0">
            {currentUser?.name?.[0] || 'C'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#191E1D]">
                {currentUser ? currentUser.name : 'Guest User'}
              </h2>
              {currentUser?.isDemo && (
                <span className="text-[10px] uppercase font-bold text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded">
                  Demo Account
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500">
              {currentUser?.email || 'Not logged in'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {currentUser ? (
            <>
              <button
                onClick={() => setAuthMode('signin')}
                className="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-[#FCFBF7] border border-neutral-200 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                Switch User
              </button>
              <button
                onClick={logout}
                className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setAuthMode('signin')}
                className="px-4 py-2 text-xs font-semibold text-[#1B4332] bg-[#EBF7EE] rounded-lg hover:bg-[#D8F3DC] transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={enterDemoMode}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4332] rounded-lg hover:bg-[#2D6A4F] transition-colors"
              >
                Enter Demo Mode
              </button>
            </div>
          )}
        </div>
      </div>

      {/* USER PREFERENCES FORM */}
      {currentUser && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#191E1D]">Personal Preferences</h2>
            {savedNotice && (
              <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Changes saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 uppercase">
                Full Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-1 focus:ring-[#1B4332] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 uppercase">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={currentUser.email}
                className="w-full px-3.5 py-2 text-xs border border-neutral-200 rounded-xl bg-neutral-50 text-neutral-500 cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 uppercase">
                Preferred Currency Symbol
              </label>
              <select
                value={currency}
                onChange={e => setCurrency(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:outline-none text-neutral-800"
              >
                <option value="₹">₹ (Indian Rupee - INR)</option>
                <option value="$">$ (US Dollar - USD)</option>
                <option value="€">€ (Euro - EUR)</option>
                <option value="£">£ (British Pound - GBP)</option>
                <option value="¥">¥ (Japanese Yen - JPY)</option>
                <option value="AED ">AED (Emirati Dirham)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 uppercase">
                Estimated Monthly Income ({currency})
              </label>
              <input
                type="number"
                value={monthlyIncome}
                onChange={e => setMonthlyIncome(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-neutral-300 rounded-xl focus:outline-none font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-xl shadow-xs transition-colors"
            >
              Save Profile Settings
            </button>
          </div>
        </form>
      )}

      {/* DATA BACKUP & RESET ACTIONS */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#191E1D]">Data Management & Portability</h2>
          <p className="text-xs text-neutral-500">
            Export your conscious spending ledger or reset to standard demonstration scenarios.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
          <button
            onClick={handleExportData}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold text-[#1B4332] bg-[#FCFBF7] border border-[#1B4332]/25 rounded-xl hover:bg-[#EBF7EE] transition-colors flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Download Data Backup (JSON)</span>
          </button>

          <button
            onClick={() => {
              if (confirm('Reset all CashMind data to initial ₹10,000 budget & ₹6,500 spending state?')) {
                resetAllData();
              }
            }}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold text-neutral-700 bg-neutral-100 border border-neutral-200 rounded-xl hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset to Standard Demo State</span>
          </button>
        </div>
      </div>

      {/* AUTH MODAL (Sign In, Sign Up, Forgot Password) */}
      {authMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1B4332] text-white">
              <h2 className="text-base font-semibold">
                {authMode === 'signin' && 'Sign In to CashMind'}
                {authMode === 'signup' && 'Create CashMind Account'}
                {authMode === 'forgot' && 'Reset Password'}
              </h2>
              <button
                onClick={() => setAuthMode(null)}
                className="p-1 text-white/80 hover:text-white rounded-md"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="p-6 space-y-4 text-xs">
              {authSuccessMsg && (
                <div className="p-3 bg-[#EBF7EE] border border-[#1B4332]/20 text-[#1B4332] rounded-xl font-medium">
                  {authSuccessMsg}
                </div>
              )}

              {authMode === 'signup' && (
                <div className="space-y-1">
                  <label className="block font-semibold text-neutral-700 uppercase">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={e => setAuthName(e.target.value)}
                    placeholder="e.g. Maya Sharma"
                    className="w-full px-3.5 py-2 border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="block font-semibold text-neutral-700 uppercase">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={e => setAuthEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2 border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                />
              </div>

              {authMode !== 'forgot' && (
                <div className="space-y-1">
                  <label className="block font-semibold text-neutral-700 uppercase">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2 border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                  />
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                {authMode === 'signin' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setAuthMode('forgot')}
                      className="text-neutral-500 hover:underline"
                    >
                      Forgot password?
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('signup')}
                      className="text-[#1B4332] font-semibold hover:underline"
                    >
                      Need an account? Sign Up
                    </button>
                  </>
                )}
                {authMode === 'signup' && (
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className="text-[#1B4332] font-semibold hover:underline ml-auto"
                  >
                    Already have an account? Sign In
                  </button>
                )}
                {authMode === 'forgot' && (
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className="text-[#1B4332] font-semibold hover:underline"
                  >
                    Back to Sign In
                  </button>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#1B4332] text-white font-semibold rounded-xl hover:bg-[#2D6A4F] transition-colors shadow-xs"
                >
                  {authMode === 'signin' && 'Sign In'}
                  {authMode === 'signup' && 'Create Account'}
                  {authMode === 'forgot' && 'Send Reset Link'}
                </button>
              </div>

              {/* Fast Demo Mode Shortcut */}
              <div className="pt-2 text-center border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    enterDemoMode();
                    setAuthMode(null);
                  }}
                  className="text-[#1B4332] font-semibold hover:underline"
                >
                  Or explore in pre-loaded Demo Mode →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
