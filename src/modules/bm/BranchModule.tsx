import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Menu, Plus, Search, X } from 'lucide-react';
import { BranchManagerDashboard } from '../../components/branch/BranchManagerDashboard';
import { Toast } from '../../components/common/Toast';
import { TableSkeleton } from '../../components/common/ViewSkeleton';
import { BusinessReportsView, DailyEntriesView, DocumentsView, ProductsStockView } from '../../components/common/BusinessDataViews';
import { AccountsView } from '../../components/common/BranchAndAccountsViews';
import { HomeSummaryView } from '../../components/common/HomeSummaryView';
import { SalesHistoryView } from '../../components/common/SalesHistoryView';
import { InvoiceDetailModal, RecordSaleModal } from '../../components/modals/ActionModals';
import { useIMSStore } from '../../hooks/useIMSStore';
import { BranchPage, Transaction } from '../../types/ims';
import { ApiUser, apiRequest, signOut } from '../../utils/api';
import { BranchSidebar } from './BranchSidebar';

const loadBranchSubViews = () => import('../../components/branch/BranchSubViews');

const LazyBranchSalesView = lazy(() =>
  loadBranchSubViews().then((m) => ({ default: m.BranchSalesView }))
);
const LazyBranchInventoryView = lazy(() =>
  loadBranchSubViews().then((m) => ({ default: m.BranchInventoryView }))
);
const LazyBranchReportsView = lazy(() =>
  loadBranchSubViews().then((m) => ({ default: m.BranchReportsView }))
);
const LazyBranchProfileView = lazy(() =>
  loadBranchSubViews().then((m) => ({ default: m.BranchProfileView }))
);

const VALID_BRANCH_PAGES: readonly BranchPage[] = [
  'dashboard',
  'sales',
  'inventory',
  'documents',
  'entries',
  'reports',
  'workers',
  'profile',
];

const BRANCH_PAGE_META: Record<BranchPage, { title: string; subtitle: string }> = {
  dashboard: { title: '', subtitle: '' },
  sales: { title: 'Sales List', subtitle: 'Recorded sales and payment details' },
  inventory: { title: 'Products & Stock', subtitle: 'Product list, stock warnings and received goods' },
  documents: { title: 'Business Documents', subtitle: 'Bills, invoices and receipts saved safely' },
  entries: { title: 'Daily Entries', subtitle: 'Daily sales, purchases, expenses and cash' },
  reports: { title: 'Branch Reports', subtitle: 'Reports from saved entries and stock records' },
  workers: { title: 'Workers', subtitle: 'Workers at this branch' },
  profile: { title: 'Manager Profile', subtitle: 'Personal identity, shift preferences, and alert settings' },
};

function parseBranchPage(pathname: string): { page: BranchPage; canonical: boolean } {
  const clean = pathname.replace(/\/+$/, '');
  const match = clean.match(/^\/bm\/([^/]+)$/);
  if (match) {
    const candidate = match[1].toLowerCase() as BranchPage;
    if (VALID_BRANCH_PAGES.includes(candidate)) {
      return { page: candidate, canonical: clean === `/bm/${candidate}` };
    }
  }
  return { page: 'dashboard', canonical: false };
}

function pageForRole(page: BranchPage, user: ApiUser): BranchPage {
  return user.role === 'Worker' && (page === 'sales' || page === 'reports') ? 'dashboard' : page;
}

export function BranchModule({ user }: { user: ApiUser }) {
  const store = useIMSStore();
  const { state } = store;

  const [activePage, setActivePage] = useState<BranchPage>(() => pageForRole(parseBranchPage(window.location.pathname).page, user));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recordSaleOpen, setRecordSaleOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [databaseBranch, setDatabaseBranch] = useState<{ code: string; name: string; manager_name: string; address: string; phone: string; low_stock_count: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync canonical /bm/<page> URL on mount and browser back/forward
  useEffect(() => {
    const parsed = parseBranchPage(window.location.pathname);
    const page = pageForRole(parsed.page, user);
    if (!parsed.canonical || parsed.page !== page) {
      window.history.replaceState(null, '', `/bm/${page}`);
    }
    setActivePage(page);

    const handlePopState = () => {
      const next = pageForRole(parseBranchPage(window.location.pathname).page, user);
      if (window.location.pathname !== `/bm/${next}`) window.history.replaceState(null, '', `/bm/${next}`);
      setActivePage(next);
      setSearchQuery('');
      setMobileSearchOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user]);

  // Quietly prefetch lazy branch sub-views during idle time
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetch = () => {
      void loadBranchSubViews();
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetch, { timeout: 2200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 1400);
    return () => window.clearTimeout(timer);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  useEffect(() => {
    apiRequest<Array<{ code: string; name: string; manager_name: string; address: string; phone: string; low_stock_count: number }>>('/api/branches')
      .then((branches) => setDatabaseBranch(branches[0] || null))
      .catch((error: unknown) => showToast(error instanceof Error ? error.message : 'Could not load branch details.'));
  }, [showToast]);

  const navigate = useCallback(
    (page: BranchPage) => {
      const target = `/bm/${page}`;
      if (window.location.pathname !== target) {
        window.history.pushState(null, '', target);
      }
      setActivePage(page);
      store.setBranchPage(page);
      setSearchQuery('');
      setMobileSearchOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [store]
  );

  const activeBranch = useMemo(
    () => {
      const branch = state.branches.find((b) => b.code === (user.branchCode || state.activeBranchCode)) || state.branches[0];
      return databaseBranch ? { ...branch, code: databaseBranch.code, name: databaseBranch.name, manager: databaseBranch.manager_name, address: databaseBranch.address, phone: databaseBranch.phone } : { ...branch, code: user.branchCode || branch.code };
    },
    [state.branches, state.activeBranchCode, user.branchCode, databaseBranch]
  );

  const selectedInvoice: Transaction | null = useMemo(
    () => state.transactions.find((t) => t.id === selectedInvoiceId) || null,
    [state.transactions, selectedInvoiceId]
  );

  const headerTitle =
    activePage === 'dashboard'
      ? `${activeBranch.name} Home`
      : BRANCH_PAGE_META[activePage].title;

  const headerSubtitle =
    activePage === 'dashboard'
      ? `Branch-scoped operational data · Shift open since ${activeBranch.shiftOpenSince}`
      : BRANCH_PAGE_META[activePage].subtitle;

  const searchPlaceholder =
    activePage === 'inventory'
      ? 'Search products...'
      : 'Search invoices or cashiers...';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F2F0E7] text-[#111111] overflow-x-clip">
      <BranchSidebar
        activePage={activePage}
        activeBranch={activeBranch}
        branches={[activeBranch]}
        branchLowStockCount={databaseBranch?.low_stock_count || 0}
        canManageWorkers={user.role === 'Branch Manager'}
        canViewSales={user.role !== 'Worker'}
        canViewReports={user.role !== 'Worker'}
        profile={{ ...state.branchProfile, name: user.name, email: user.email, initials: user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={navigate}
        onPrefetchSubViews={() => void loadBranchSubViews()}
        onChangeBranch={(code) => {
          store.setActiveBranch(code);
          showToast(`Switched branch workspace to ${code}`);
        }}
      />

      <div className="flex-1 flex flex-col min-w-0 pattern-grid-ivory">
        <header className="bg-[#F2F0E7]/95 backdrop-blur-sm border-b border-[#DFDCD2] px-4 sm:px-6 lg:px-8 py-3.5 sm:py-5 flex flex-col gap-3 sticky top-0 z-20">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#D2CEC2] bg-[#FAF9F5] text-[#111111] hover:bg-[#111111] hover:text-[#F5EF00] transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" strokeWidth={1.6} />
              </button>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <h1 className="font-headline text-[21px] sm:text-[28px] lg:text-[32px] font-light tracking-[-0.03em] leading-tight text-[#111111] truncate">
                    {headerTitle}
                  </h1>
                  <span className="hidden sm:inline-flex font-mono text-[11px] font-semibold bg-[#FF914D] text-[#111111] px-2.5 py-1 rounded-full whitespace-nowrap shrink-0">
                    {activeBranch.code}
                  </span>
                </div>
                {headerSubtitle && (
                  <p className="hidden sm:block font-body text-[13px] text-[#59564E] mt-0.5 truncate">
                    {headerSubtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => { void signOut().finally(() => window.location.assign('/')); }} aria-label="Sign out" title="Sign out" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D2CEC2] bg-[#FAF9F5]"><LogOut className="h-4 w-4" /></button>
              <div className="relative hidden md:flex items-center">
                <Search className="w-4 h-4 text-[#59564E] absolute left-3.5 pointer-events-none" strokeWidth={1.6} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label="Search branch workspace"
                  className="w-48 lg:w-64 pl-10 pr-4 py-2.5 rounded-full border border-[#D2CEC2] bg-[#FAF9F5] font-body text-[13px] text-[#111111] placeholder:text-[#7C7970] focus:border-[#111111] focus:outline-none transition-colors"
                />
              </div>

              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
                className={`md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border transition-colors cursor-pointer ${
                  mobileSearchOpen || searchQuery
                    ? 'bg-[#111111] text-[#F5EF00] border-[#111111]'
                    : 'bg-[#FAF9F5] text-[#111111] border-[#D2CEC2]'
                }`}
              >
                {mobileSearchOpen ? (
                  <X className="w-4 h-4" strokeWidth={1.7} />
                ) : (
                  <Search className="w-4 h-4" strokeWidth={1.7} />
                )}
              </button>

              <button
                type="button"
                onClick={() => setRecordSaleOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-5 py-2.5 rounded-full font-body text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 bg-[#FF914D] text-[#111111] hover:bg-[#F5EF00]"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span className="hidden sm:inline">Record Sale</span>
              </button>
            </div>
          </div>

          {mobileSearchOpen && (
            <div className="md:hidden relative flex items-center animate-view-enter">
              <Search className="w-4 h-4 text-[#59564E] absolute left-3.5 pointer-events-none" strokeWidth={1.6} />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Search branch workspace mobile"
                className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[#111111] bg-[#FAF9F5] font-body text-[14px] text-[#111111] placeholder:text-[#7C7970] focus:outline-none"
              />
            </div>
          )}
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 max-w-[1440px] w-full mx-auto">
          <div key={`bm-${activeBranch.code}-${activePage}`} className="animate-view-enter">
            {activePage === 'dashboard' ? (
              <HomeSummaryView user={user} branchCode={activeBranch.code} onNavigate={navigate} />
            ) : (
              <Suspense fallback={<TableSkeleton />}>
                {activePage === 'sales' && (
                  <SalesHistoryView branches={[{ code: user.branchCode || activeBranch.code, name: activeBranch.name }]} activeBranchCode={user.branchCode || activeBranch.code} user={user} onRecordSale={() => setRecordSaleOpen(true)} />
                )}
                {activePage === 'inventory' && (
                  <ProductsStockView branches={state.branches} activeBranchCode={user.branchCode || activeBranch.code} user={user} onToast={showToast} />
                )}
                {activePage === 'documents' && <DocumentsView branches={state.branches} activeBranchCode={user.branchCode || activeBranch.code} user={user} onToast={showToast} />}
                {activePage === 'entries' && <DailyEntriesView branches={state.branches} activeBranchCode={user.branchCode || activeBranch.code} user={user} onToast={showToast} />}
                {activePage === 'reports' && (
                  <BusinessReportsView branches={state.branches} activeBranchCode={user.branchCode || activeBranch.code} user={user} onToast={showToast} />
                )}
                {activePage === 'workers' && user.role === 'Branch Manager' && <AccountsView user={user} branches={state.branches} onToast={showToast} />}
                {activePage === 'profile' && (
                  <LazyBranchProfileView
                    branch={activeBranch}
                    profile={state.branchProfile}
                    onSaveProfile={store.updateBranchProfile}
                    onToast={showToast}
                  />
                )}
              </Suspense>
            )}
          </div>
        </main>
      </div>

      <RecordSaleModal
        key={`bm-sale-${activeBranch.code}-${recordSaleOpen ? 'open' : 'closed'}`}
        open={recordSaleOpen}
        branches={[{ code: user.branchCode || activeBranch.code, name: activeBranch.name }]}
        defaultBranchCode={user.branchCode || activeBranch.code}
        allowBranchSelect={false}
        onClose={() => setRecordSaleOpen(false)}
        onSubmit={async (payload) => {
          await apiRequest('/api/entries', { method: 'POST', body: JSON.stringify({ branch_code: payload.branchCode, entry_date: new Date().toISOString().slice(0, 10), entry_type: 'sale', amount: payload.amount, payment_method: payload.payment, notes: `Sale entered by ${payload.cashier}`, items: [{ product_id: payload.productId, quantity: payload.items }] }) });
          showToast(`Sale saved. Stock has been updated.`);
        }}
      />

      <InvoiceDetailModal
        transaction={selectedInvoice}
        branchName={
          selectedInvoice
            ? state.branches.find((b) => b.code === selectedInvoice.branchCode)?.name
            : undefined
        }
        onClose={() => setSelectedInvoiceId(null)}
        onToggleRefund={(id) => {
          store.toggleTransactionRefund(id);
          showToast(`Updated status for ${id}`);
        }}
      />

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </div>
  );
}
