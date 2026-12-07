/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState } from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Table2,
  GitBranch,
  Clock3,
  Package,
  PackagePlus,
  PackageCheck,
  RotateCcw,
  MapPin,
  Search,
  FileText,
  FileSpreadsheet,
  HardDrive,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Info,
  Languages,
} from 'lucide-react';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { TRANSLATIONS } from './i18n/translations';
import type { Beneficiary, Language, NavSection, ToastMessage } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BeneficiaryDetailsModal } from './components/BeneficiaryDetailsModal';
import { HelpGuideModal } from './components/HelpGuideModal';
import { DashboardView } from './pages/DashboardView';
import { BeneficiaryRegistrationView } from './pages/BeneficiaryRegistrationView';
import { AllRecordsView } from './pages/AllRecordsView';
import { ApplicationTrackingView } from './pages/ApplicationTrackingView';
import { PendingApplicationsView } from './pages/PendingApplicationsView';
import { EquipmentManagementView } from './pages/EquipmentManagementView';
import { EquipmentReceivedView } from './pages/EquipmentReceivedView';
import { EquipmentIssuedView } from './pages/EquipmentIssuedView';
import { EquipmentReturnedView } from './pages/EquipmentReturnedView';
import { GNDivisionManagementView } from './pages/GNDivisionManagementView';
import { AdvancedSearchView } from './pages/AdvancedSearchView';
import { PDFReportsView } from './pages/PDFReportsView';
import { ExcelExportView } from './pages/ExcelExportView';
import { BackupRestoreView } from './pages/BackupRestoreView';
import { UserManagementView } from './pages/UserManagementView';
import { SettingsView } from './pages/SettingsView';

const NAV_ITEMS: Array<{
  id: NavSection;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'registration', icon: UserPlus },
  { id: 'records', icon: Table2 },
  { id: 'tracking', icon: GitBranch },
  { id: 'pending', icon: Clock3 },
  { id: 'equipment', icon: Package },
  { id: 'received', icon: PackagePlus },
  { id: 'issued', icon: PackageCheck },
  { id: 'returned', icon: RotateCcw },
  { id: 'divisions', icon: MapPin },
  { id: 'search', icon: Search },
  { id: 'reports', icon: FileText },
  { id: 'excel', icon: FileSpreadsheet },
  { id: 'backup', icon: HardDrive },
  { id: 'users', icon: Users },
  { id: 'settings', icon: Settings },
];

function AppShell() {
  const {
    authReady,
    user,
    userProfile,
    profileLoading,
    isAdmin,
    isActiveStaff,
    settings,
    signInWithGoogle,
    logout,
  } = useFirebase();

  const [language, setLanguage] = useState<Language>('en');
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editingBeneficiary, setEditingBeneficiary] = useState<Beneficiary | null>(null);
  const [viewingBeneficiary, setViewingBeneficiary] = useState<Beneficiary | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const t = TRANSLATIONS[language];

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const handleLogin = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSelectNav = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
  };

  const handleEditBeneficiary = (b: Beneficiary) => {
    setEditingBeneficiary(b);
    setActiveNav('registration');
  };

  if (!authReady || (user && profileLoading)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  // Unauthenticated Sign-In Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6">
        <div className="max-w-5xl w-full mx-auto flex items-center justify-between py-2">
          <div className="text-sm font-semibold text-blue-900">
            Divisional Secretariat · Sri Lanka
          </div>
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded-md font-medium ${
                language === 'en' ? 'bg-blue-700 text-white' : 'text-slate-600'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('ta')}
              className={`px-2.5 py-1 rounded-md font-medium ${
                language === 'ta' ? 'bg-blue-700 text-white' : 'text-slate-600'
              }`}
            >
              தமிழ்
            </button>
          </div>
        </div>

        <div className="max-w-lg w-full mx-auto bg-white border border-slate-200 rounded-2xl p-8 space-y-6 my-auto">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.divisionTitle}</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 leading-snug text-balance">
              {t.appTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{t.signInSubtitle}</p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleLogin}
            className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 text-white font-medium text-sm rounded-xl transition-colors disabled:opacity-60 flex items-center justify-center gap-2.5"
          >
            <ShieldCheck className="w-4 h-4" />
            {signingIn ? 'Signing in...' : t.signInButton}
          </button>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>Role-Based Access (Admin &amp; Officer)</span>
            <span>Cloud Firestore Secured</span>
          </div>
        </div>

        <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-400 py-2">
          Social Services Division · Divisional Secretariat Assistive Equipment Register
        </footer>
      </div>
    );
  }

  // Suspended / Inactive Account Gate
  if (!isActiveStaff) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-center">
          <AlertCircle className="w-10 h-10 text-amber-600 mx-auto" />
          <h2 className="text-lg font-semibold text-slate-900">{t.inactiveAccountTitle}</h2>
          <p className="text-sm text-slate-600">{t.inactiveAccountDesc}</p>
          <p className="text-xs font-mono-tabular text-slate-500">{user.email}</p>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            {t.logout}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation (264px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[264px] bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-blue-700 truncate">
              {t.divisionTitle}
            </div>
            <div className="text-sm font-bold text-slate-900 truncate">
              Equipment Register
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 text-slate-500 hover:text-slate-800 lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors text-left ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                <span className="truncate">{t.nav[item.id]}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                {settings.officeNameEn}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {t.nav[activeNav]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Language Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <Languages className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5 hidden sm:inline" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === 'ta'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                தமிழ்
              </button>
            </div>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.helpGuide}</span>
            </button>

            <div className="hidden sm:flex flex-col text-right leading-tight">
              <span className="text-xs font-semibold text-slate-900 truncate max-w-[160px]">
                {userProfile?.displayName || user.displayName || user.email}
              </span>
              <span className="text-[11px] text-slate-500">
                {isAdmin ? t.roleAdmin : t.roleOfficer}
              </span>
            </div>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <DashboardView
              t={t}
              onNavigate={setActiveNav}
              onViewBeneficiary={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'registration' && (
            <BeneficiaryRegistrationView
              t={t}
              editingBeneficiary={editingBeneficiary}
              onClearEditing={() => setEditingBeneficiary(null)}
              onViewDetails={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'records' && (
            <AllRecordsView
              t={t}
              onEdit={handleEditBeneficiary}
              onViewDetails={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'tracking' && (
            <ApplicationTrackingView t={t} onNotify={notify} />
          )}
          {activeNav === 'pending' && (
            <PendingApplicationsView
              t={t}
              language={language}
              onViewDetails={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'equipment' && (
            <EquipmentManagementView
              t={t}
              language={language}
              onViewBeneficiary={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'received' && (
            <EquipmentReceivedView
              t={t}
              language={language}
              onOpenReturns={() => setActiveNav('returned')}
              onNotify={notify}
            />
          )}
          {activeNav === 'issued' && (
            <EquipmentIssuedView t={t} language={language} onNotify={notify} />
          )}
          {activeNav === 'returned' && (
            <EquipmentReturnedView
              t={t}
              onViewBeneficiary={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'divisions' && (
            <GNDivisionManagementView
              t={t}
              language={language}
              onViewBeneficiary={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'search' && (
            <AdvancedSearchView
              t={t}
              language={language}
              onViewDetails={setViewingBeneficiary}
              onNotify={notify}
            />
          )}
          {activeNav === 'reports' && (
            <PDFReportsView t={t} language={language} onNotify={notify} />
          )}
          {activeNav === 'excel' && <ExcelExportView t={t} onNotify={notify} />}
          {activeNav === 'backup' && <BackupRestoreView t={t} onNotify={notify} />}
          {activeNav === 'users' && <UserManagementView t={t} onNotify={notify} />}
          {activeNav === 'settings' && (
            <SettingsView
              t={t}
              language={language}
              onChangeLanguage={setLanguage}
              onOpenGuide={() => setHelpOpen(true)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full no-print">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-start gap-2.5 p-3.5 rounded-xl border bg-white shadow-md text-xs font-medium ${
                toast.type === 'success'
                  ? 'border-emerald-200 text-emerald-900'
                  : toast.type === 'error'
                  ? 'border-red-200 text-red-900'
                  : 'border-blue-200 text-blue-900'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              )}
              <span className="flex-1 leading-relaxed">{toast.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <BeneficiaryDetailsModal
        beneficiary={viewingBeneficiary}
        settings={settings}
        language={language}
        onClose={() => setViewingBeneficiary(null)}
      />

      <HelpGuideModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AppShell />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
