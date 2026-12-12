import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileScan,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Recycle,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingDown,
  Wrench,
  X,
} from 'lucide-react';

import { auth, getMemorySessionToken, logOutAll } from './lib/firebase.ts';
import { api } from './lib/api.ts';
import type {
  AppSection,
  DashboardSummary,
  ProductRecord,
  UserProfile,
} from './types/proofly.ts';
import { ProoflyLogo } from './components/ProoflyLogo.tsx';
import { ToastProvider, useToast } from './components/Toast.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { DashboardView } from './components/views/DashboardView.tsx';
import { ProductsView } from './components/views/ProductsView.tsx';
import { ProductPassportView } from './components/views/ProductPassportView.tsx';
import { ScanInvoiceView } from './components/views/ScanInvoiceView.tsx';
import { WarrantyTrackerView } from './components/views/WarrantyTrackerView.tsx';
import { RepairAssistantView } from './components/views/RepairAssistantView.tsx';
import { RepairVsReplaceView } from './components/views/RepairVsReplaceView.tsx';
import { ResaleEstimatorView } from './components/views/ResaleEstimatorView.tsx';
import { MaintenanceView } from './components/views/MaintenanceView.tsx';
import { AiInsightsView } from './components/views/AiInsightsView.tsx';
import { AnalyticsView } from './components/views/AnalyticsView.tsx';
import { EwasteView } from './components/views/EwasteView.tsx';
import { SettingsView } from './components/views/SettingsView.tsx';

const NAV_ITEMS: { id: AppSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'My Products', icon: Package },
  { id: 'scan-invoice', label: 'Scan Invoice', icon: FileScan },
  { id: 'warranty-tracker', label: 'Warranty Tracker', icon: ShieldCheck },
  { id: 'repair-assistant', label: 'AI Repair Assistant', icon: Wrench },
  { id: 'repair-vs-replace', label: 'Repair vs. Replace', icon: Scale },
  { id: 'resale-estimator', label: 'Resale Estimator', icon: TrendingDown },
  { id: 'maintenance', label: 'Maintenance', icon: CalendarClock },
  { id: 'ai-insights', label: 'AI Insights', icon: Sparkles },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'ewaste', label: 'E-Waste Management', icon: Recycle },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SECTION_LABELS: Record<AppSection, string> = {
  dashboard: 'Dashboard',
  products: 'My Products',
  'product-detail': 'Digital Product Passport',
  'scan-invoice': 'Scan Invoice',
  'warranty-tracker': 'Warranty Tracker',
  'repair-assistant': 'AI Repair Assistant',
  'repair-vs-replace': 'Repair vs. Replace',
  'resale-estimator': 'Resale Estimator',
  maintenance: 'Maintenance',
  'ai-insights': 'AI Insights',
  analytics: 'Analytics',
  ewaste: 'E-Waste Management',
  settings: 'Settings',
};

function ProoflyShell() {
  const { toast } = useToast();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('proofly_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  const [section, setSection] = useState<AppSection>('dashboard');
  const [selectedProductId, setSelectedProductId] = useState<number | undefined>(undefined);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('proofly_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage restrictions
    }
  }, [darkMode]);

  const toggleTheme = () => setDarkMode((prev) => !prev);

  const loadWorkspaceData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [sumRes, prodRes] = await Promise.all([
        api.getDashboardSummary(),
        api.listProducts(),
      ]);
      setSummary(sumRes);
      setProducts(prodRes.products);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Could not sync workspace data.', 'error');
    } finally {
      setDataLoading(false);
    }
  }, [toast]);

  // Listen to Firebase Auth state changes (Google Sign-In persistence)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const { user: profile } = await api.getMe();
          setUser(profile);
        } catch {
          setUser(null);
        }
      } else if (!getMemorySessionToken()) {
        setUser(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      loadWorkspaceData();
    } else {
      setSummary(null);
      setProducts([]);
    }
  }, [user, loadWorkspaceData]);

  const handleAuthenticated = (authenticatedUser: UserProfile) => {
    setUser(authenticatedUser);
    setAuthModalMode(null);
    setSection('dashboard');
    toast(`Signed in as ${authenticatedUser.displayName}`, 'success');
  };

  const handleLogout = async () => {
    await logOutAll();
    setUser(null);
    setSummary(null);
    setProducts([]);
    setSection('dashboard');
    setMobileNavOpen(false);
    toast('You have been signed out.', 'info');
  };

  const handleNavigate = (next: AppSection, productId?: number) => {
    setSection(next);
    if (productId !== undefined) setSelectedProductId(productId);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#07101E]">
        <div className="flex flex-col items-center gap-3">
          <ProoflyLogo size="lg" />
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading Proofly workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LandingPage
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
          onOpenAuth={(mode) => setAuthModalMode(mode)}
        />
        {authModalMode && (
          <AuthModal
            initialMode={authModalMode}
            onClose={() => setAuthModalMode(null)}
            onAuthenticated={handleAuthenticated}
          />
        )}
      </>
    );
  }

  const reminderCount = summary?.reminders.length ?? 0;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#07101E] text-[#0B172A] dark:text-slate-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#0B172A] text-slate-200 border-r border-slate-800 transition-all duration-200 ${
          sidebarCollapsed ? 'w-18' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="cursor-pointer"
          >
            <ProoflyLogo size="sm" showWordmark={!sidebarCollapsed} inverted />
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav aria-label="Workspace sidebar" className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              section === item.id || (section === 'product-detail' && item.id === 'products');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-slate-800/80">
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? 'Logout' : undefined}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-rose-950/60 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="whitespace-nowrap">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#07101E]/70 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[85vw] flex flex-col bg-[#0B172A] text-slate-200 h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
              <ProoflyLogo size="sm" inverted />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  section === item.id || (section === 'product-detail' && item.id === 'products');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-2.5 border-t border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-rose-950/60 hover:text-rose-200 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/90 dark:bg-[#0B1628]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              <span>Proofly</span>
              <span className="mx-2 text-slate-300 dark:text-slate-600">/</span>
              <span className="font-semibold text-[#0B172A] dark:text-white">
                {SECTION_LABELS[section]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('warranty-tracker')}
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label={`Warranty alerts (${reminderCount})`}
              title={`${reminderCount} upcoming warranty alert(s)`}
            >
              <Bell className="w-4 h-4" />
              {reminderCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-amber-600 text-[10px] font-mono font-bold text-white flex items-center justify-center">
                  {reminderCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="hidden sm:inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span className="w-7 h-7 rounded-lg bg-[#0B172A] dark:bg-teal-600 text-white text-xs font-bold flex items-center justify-center">
                {user.displayName.charAt(0).toUpperCase()}
              </span>
              <span className="text-xs font-medium text-[#0B172A] dark:text-slate-200 max-w-32 truncate">
                {user.displayName}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              user={user}
              summary={summary}
              loading={dataLoading}
              onRefresh={loadWorkspaceData}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'products' && (
            <ProductsView
              user={user}
              products={products}
              loading={dataLoading}
              onRefresh={loadWorkspaceData}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'product-detail' && selectedProductId && (
            <ProductPassportView
              user={user}
              productId={selectedProductId}
              onBack={() => handleNavigate('products')}
              onRefreshAll={loadWorkspaceData}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'scan-invoice' && (
            <ScanInvoiceView
              user={user}
              onRefresh={loadWorkspaceData}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'warranty-tracker' && (
            <WarrantyTrackerView
              products={products}
              initialProductId={selectedProductId}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'repair-assistant' && (
            <RepairAssistantView
              user={user}
              products={products}
              initialProductId={selectedProductId}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'repair-vs-replace' && (
            <RepairVsReplaceView
              user={user}
              products={products}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'resale-estimator' && (
            <ResaleEstimatorView
              user={user}
              products={products}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'maintenance' && (
            <MaintenanceView
              user={user}
              products={products}
              onRefreshDashboard={loadWorkspaceData}
            />
          )}

          {section === 'ai-insights' && (
            <AiInsightsView products={products} onNavigate={handleNavigate} />
          )}

          {section === 'analytics' && <AnalyticsView user={user} summary={summary} />}

          {section === 'ewaste' && (
            <EwasteView user={user} products={products} onNavigate={handleNavigate} />
          )}

          {section === 'settings' && (
            <SettingsView
              user={user}
              darkMode={darkMode}
              hasDemoData={Boolean(summary?.stats.hasDemoData)}
              onToggleTheme={toggleTheme}
              onUserUpdated={setUser}
              onRefreshAll={loadWorkspaceData}
              onAccountDeleted={handleLogout}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ProoflyShell />
    </ToastProvider>
  );
}
