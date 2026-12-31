import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, LogOut, Menu, Plus, Search, X } from 'lucide-react';
import { Toast } from '../../components/common/Toast';
import { BusinessReportsView, DailyEntriesView, DocumentsView, ProductsStockView } from '../../components/common/BusinessDataViews';
import { AccountsView, BranchRecordsView } from '../../components/common/BranchAndAccountsViews';
import { HomeSummaryView } from '../../components/common/HomeSummaryView';
import { SalesHistoryView } from '../../components/common/SalesHistoryView';
import { BusinessSettingsView } from '../../components/common/BusinessSettingsView';
import { TableSkeleton } from '../../components/common/ViewSkeleton';
import {
  AddBranchModal,
  BranchDetailModal,
  InvoiceDetailModal,
  NotificationsPopover,
  RecordSaleModal,
} from '../../components/modals/ActionModals';
import { useIMSStore } from '../../hooks/useIMSStore';
import { AdminPage, Transaction } from '../../types/ims';
import { ApiUser, apiRequest, signOut } from '../../utils/api';
import { AdminSidebar } from './AdminSidebar';

const loadAdminSubViews = () => import('../../components/admin/AdminSubViews');

const LazyAdminBranchesView = lazy(() =>
  loadAdminSubViews().then((m) => ({ default: m.AdminBranchesView }))
);
const LazyAdminStaffView = lazy(() =>
  loadAdminSubViews().then((m) => ({ default: m.AdminStaffView }))
);
const LazyAdminSalesView = lazy(() =>
  loadAdminSubViews().then((m) => ({ default: m.AdminSalesView }))
);
const LazyAdminInventoryView = lazy(() =>
  loadAdminSubViews().then((m) => ({ default: m.AdminInventoryView }))
);
const LazyAdminReportsView = lazy(() =>
  loadAdminSubViews().then((m) => ({ default: m.AdminReportsView }))
);

const VALID_ADMIN_PAGES: readonly AdminPage[] = [
  'dashboard',
  'branches',
  'staff',
  'sales',
  'inventory',
  'documents',
  'entries',
  'reports',
  'settings',
];

const ADMIN_PAGE_META: Record<AdminPage, { title: string; subtitle?: string }> = {
  dashboard: { title: 'Home' },
  branches: { title: 'Branches', subtitle: 'Branch addresses, managers and business activity' },
  staff: { title: 'Workers', subtitle: 'Branch managers and worker accounts' },
  sales: { title: 'Sales List', subtitle: 'Recorded sales from the selected branches and dates' },
  inventory: { title: 'Products & Stock', subtitle: 'Product list, stock warnings and branch stock transfers' },
  documents: { title: 'Business Documents', subtitle: 'Bills, invoices and receipts saved safely' },
  entries: { title: 'Daily Entries', subtitle: 'Daily sales, purchases, expenses and cash' },
  reports: { title: 'Reports', subtitle: 'Reports from saved entries and stock records' },
  settings: { title: 'System Settings', subtitle: 'Organization defaults, thresholds, and alert policies' },
};

function parseAdminPage(pathname: string): { page: AdminPage; canonical: boolean } {
  const clean = pathname.replace(/\/+$/, '');
  const match = clean.match(/^\/admin\/([^/]+)$/);
  if (match) {
    const candidate = match[1].toLowerCase() as AdminPage;
    if (VALID_ADMIN_PAGES.includes(candidate)) {
      return { page: candidate, canonical: clean === `/admin/${candidate}` };
    }
  }
  return { page: 'dashboard', canonical: false };
}

export function AdminModule({ user }: { user: ApiUser }) {
  const store = useIMSStore();
  const { state } = store;

  const [activePage, setActivePage] = useState<AdminPage>(() => parseAdminPage(window.location.pathname).page);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [addBranchOpen, setAddBranchOpen] = useState(false);
  const [recordSaleOpen, setRecordSaleOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [inspectedBranchCode, setInspectedBranchCode] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [dbBranches, setDbBranches] = useState<Array<{ code: string; name: string; worker_count?: number; low_stock_count?: number }>>([]);
  const toastTimerRef = useRef<number | null>(null);
  const notifWrapperRef = useRef<HTMLDivElement | null>(null);

  // Sync canonical /admin/<page> URL on mount and browser back/forward
  useEffect(() => {
    const { page, canonical } = parseAdminPage(window.location.pathname);
    if (!canonical) {
      window.history.replaceState(null, '', `/admin/${page}`);
    }
    setActivePage(page);

    const handlePopState = () => {
      const next = parseAdminPage(window.location.pathname);
      setActivePage(next.page);
      setSearchQuery('');
      setMobileSearchOpen(false);
      setNotificationsOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Quietly prefetch lazy admin sub-views during idle time
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetch = () => {
      void loadAdminSubViews();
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
    apiRequest<Array<{ code: string; name: string; worker_count?: number; low_stock_count?: number }>>('/api/branches')
      .then(setDbBranches)
      .catch((error: unknown) => showToast(error instanceof Error ? error.message : 'Could not load branches.'));
  }, [showToast]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notifWrapperRef.current && !notifWrapperRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [notificationsOpen]);

  const navigate = useCallback(
    (page: AdminPage) => {
      const target = `/admin/${page}`;
      if (window.location.pathname !== target) {
        window.history.pushState(null, '', target);
      }
      setActivePage(page);
      store.setAdminPage(page);
      setSearchQuery('');
      setMobileSearchOpen(false);
      setNotificationsOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [store]
  );

  const totalStaffCount = useMemo(
    () => dbBranches.reduce((sum, b) => sum + (b.worker_count || 0), 0),
    [dbBranches]
  );

  const networkLowStockCount = useMemo(
    () => dbBranches.reduce((sum, b) => sum + (b.low_stock_count || 0), 0),
    [dbBranches]
  );

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const selectedInvoice: Transaction | null = useMemo(
    () => state.transactions.find((t) => t.id === selectedInvoiceId) || null,
    [state.transactions, selectedInvoiceId]
  );

  const inspectedBranch = useMemo(
    () => (inspectedBranchCode ? state.branches.find((b) => b.code === inspectedBranchCode) || null : null),
    [state.branches, inspectedBranchCode]
  );

  const inspectedBranchInventory = useMemo(
    () => (inspectedBranchCode ? state.inventory.filter((i) => i.branchCode === inspectedBranchCode) : []),
    [state.inventory, inspectedBranchCode]
  );

  const inspectedBranchTransactions = useMemo(
    () => (inspectedBranchCode ? state.transactions.filter((t) => t.branchCode === inspectedBranchCode) : []),
    [state.transactions, inspectedBranchCode]
  );

  const suggestedBranchCode = useMemo(() => {
    const nums = dbBranches
      .map((b) => Number(b.code.replace(/\D/g, '')))
      .filter((n) => !Number.isNaN(n));
    const next = (nums.length ? Math.max(...nums) : 18) + 1;
    return `BR-${String(next).padStart(3, '0')}`;
  }, [dbBranches]);

  const headerTitle = ADMIN_PAGE_META[activePage].title;
  const headerSubtitle =
    activePage === 'dashboard'
      ? `Live totals from ${dbBranches.length} saved branches`
      : ADMIN_PAGE_META[activePage].subtitle;

  const searchPlaceholder =
    activePage === 'sales'
      ? 'Search invoices or cashiers...'
      : activePage === 'staff'
      ? 'Search workers or roles...'
      : activePage === 'inventory'
      ? 'Search product codes or branches...'
      : 'Search branches or managers...';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F2F0E7] text-[#111111] overflow-x-clip">
      <AdminSidebar
        activePage={activePage}
        branchCount={dbBranches.length}
        staffTotal={totalStaffCount}
        networkLowStockCount={networkLowStockCount}
        profile={{ ...state.adminProfile, name: user.name, email: user.email, initials: user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={navigate}
        onPrefetchSubViews={() => void loadAdminSubViews()}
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
                <h1 className="font-headline text-[21px] sm:text-[28px] lg:text-[32px] font-light tracking-[-0.03em] leading-tight text-[#111111] truncate">
                  {headerTitle}
                </h1>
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
                  aria-label="Search admin workspace"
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

              <div className="relative" ref={notifWrapperRef}>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((v) => !v)}
                  aria-label={`${unreadNotificationsCount} unread notifications`}
                  className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#FAF9F5] text-[#111111] border border-[#D2CEC2] hover:bg-[#111111] hover:text-[#F5EF00] hover:border-[#111111] transition-colors cursor-pointer"
                >
                  <Bell className="w-[18px] h-[18px]" strokeWidth={1.6} />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF914D] text-[#111111] font-mono text-[10.5px] font-semibold tabular-nums border border-[#F2F0E7]">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
                <NotificationsPopover
                  open={notificationsOpen}
                  notifications={state.notifications}
                  onMarkRead={store.markNotificationRead}
                  onMarkAllRead={store.markAllNotificationsRead}
                  onSelectBranch={(code) => setInspectedBranchCode(code)}
                  onClose={() => setNotificationsOpen(false)}
                />
              </div>

              <button
                type="button"
                onClick={() => setAddBranchOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-5 py-2.5 rounded-full font-body text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 bg-[#111111] text-[#F5EF00] hover:bg-[#FF914D] hover:text-[#111111]"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span className="hidden sm:inline">Add Branch</span>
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
                aria-label="Search admin workspace mobile"
                className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[#111111] bg-[#FAF9F5] font-body text-[14px] text-[#111111] placeholder:text-[#7C7970] focus:outline-none"
              />
            </div>
          )}
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 max-w-[1440px] w-full mx-auto">
          <div key={`admin-${activePage}`} className="animate-view-enter">
            {activePage === 'dashboard' ? (
              <HomeSummaryView user={user} branchCode={state.activeBranchCode} onNavigate={navigate} />
            ) : (
              <Suspense fallback={<TableSkeleton />}>
                {activePage === 'branches' && (
                  <BranchRecordsView onAddBranch={() => setAddBranchOpen(true)} onToast={showToast} />
                )}
                {activePage === 'staff' && (
                  <AccountsView user={user} branches={dbBranches} onToast={showToast} />
                )}
                {activePage === 'sales' && (
                  <SalesHistoryView branches={dbBranches} activeBranchCode={state.activeBranchCode} user={user} onRecordSale={() => setRecordSaleOpen(true)} />
                )}
                {activePage === 'inventory' && <ProductsStockView branches={dbBranches} activeBranchCode={state.activeBranchCode} user={user} onToast={showToast} />}
                {activePage === 'documents' && <DocumentsView branches={dbBranches} activeBranchCode={state.activeBranchCode} user={user} onToast={showToast} />}
                {activePage === 'entries' && <DailyEntriesView branches={dbBranches} activeBranchCode={state.activeBranchCode} user={user} onToast={showToast} />}
                {activePage === 'reports' && (
                  <BusinessReportsView branches={dbBranches} activeBranchCode={state.activeBranchCode} user={user} onToast={showToast} />
                )}
                {activePage === 'settings' && (
                  <BusinessSettingsView onToast={showToast} />
                )}
              </Suspense>
            )}
          </div>
        </main>
      </div>

      <AddBranchModal
        key={suggestedBranchCode}
        open={addBranchOpen}
        suggestedCode={suggestedBranchCode}
        onClose={() => setAddBranchOpen(false)}
        onSubmit={async (payload) => {
          try {
            await apiRequest('/api/branches', { method: 'POST', body: JSON.stringify({ code: payload.code, name: payload.name, address: payload.address, manager_name: payload.manager, phone: payload.phone }) });
            setDbBranches((previous) => [{ code: payload.code, name: payload.name, worker_count: 0, low_stock_count: 0 }, ...previous]);
            showToast(`Branch ${payload.name} created`);
          } catch (error) {
            showToast(error instanceof Error ? error.message : 'Could not save the branch.');
          }
        }}
      />

      <RecordSaleModal
        key={`admin-sale-${recordSaleOpen ? 'open' : 'closed'}`}
        open={recordSaleOpen}
        branches={dbBranches}
        defaultBranchCode={dbBranches[0]?.code || ''}
        allowBranchSelect
        onClose={() => setRecordSaleOpen(false)}
        onSubmit={async (payload) => {
          await apiRequest('/api/entries', { method: 'POST', body: JSON.stringify({ branch_code: payload.branchCode, entry_date: new Date().toISOString().slice(0, 10), entry_type: 'sale', amount: payload.amount, payment_method: payload.payment, notes: `Sale entered by ${payload.cashier}`, items: [{ product_id: payload.productId, quantity: payload.items }] }) });
          showToast(`Sale saved at ${payload.branchCode}. Stock has been updated.`);
        }}
      />

      <BranchDetailModal
        branch={inspectedBranch}
        inventory={inspectedBranchInventory}
        transactions={inspectedBranchTransactions}
        onClose={() => setInspectedBranchCode(null)}
        onRestock={(itemId, qty) => {
          store.restockItem(itemId, qty);
          showToast(`Restocked ${qty} units`);
        }}
        onSelectInvoice={(tx) => setSelectedInvoiceId(tx.id)}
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
