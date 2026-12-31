import {
  BarChart3,
  FileText,
  LayoutDashboard,
  Package,
  ReceiptText,
  Store,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { Branch, BranchPage, UserProfile } from '../../types/ims';

interface BranchSidebarProps {
  activePage: BranchPage;
  activeBranch: Branch;
  branches: Branch[];
  branchLowStockCount: number;
  canManageWorkers?: boolean;
  canViewSales?: boolean;
  canViewReports?: boolean;
  profile: UserProfile;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (page: BranchPage) => void;
  onChangeBranch: (code: string) => void;
  onPrefetchSubViews?: () => void;
}

export function BranchSidebar({
  activePage,
  activeBranch,
  branches,
  branchLowStockCount,
  canManageWorkers = false,
  canViewSales = true,
  canViewReports = true,
  profile,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onChangeBranch,
  onPrefetchSubViews,
}: BranchSidebarProps) {
  const navItems: {
    id: BranchPage;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    ...(canViewSales ? [{ id: 'sales' as const, label: 'Sales', icon: ReceiptText }] : []),
    { id: 'inventory', label: 'Products & Stock', icon: Package, badge: branchLowStockCount },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'entries', label: 'Daily Entries', icon: ReceiptText },
    ...(canViewReports ? [{ id: 'reports' as const, label: 'Reports', icon: BarChart3 }] : []),
    ...(canManageWorkers ? [{ id: 'workers' as const, label: 'Workers', icon: Users }] : []),
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, page: BranchPage) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(page);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`fixed inset-0 bg-[#111111]/60 z-30 lg:hidden transition-opacity duration-200 ease-out ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        className={`fixed lg:sticky lg:top-0 inset-y-0 left-0 z-40 w-[240px] lg:w-[232px] max-w-[82vw] shrink-0 h-[100dvh] bg-[#1C1B19] text-[#F2F0E7] flex flex-col justify-between transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] p-4 will-change-transform ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0 lg:shadow-none'
        }`}
      >
        <div className="flex flex-col gap-7 overflow-y-auto">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-1 pt-1">
            <a
              href="/bm/dashboard"
              onClick={(e) => handleLinkClick(e, 'dashboard')}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-[#FF914D] text-[#111111]">
                <Store className="w-[18px] h-[18px]" strokeWidth={1.6} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-[17px] font-medium tracking-tight text-[#F2F0E7] leading-tight whitespace-nowrap">
                  Vanguard
                </span>
                <span className="font-mono text-[11px] truncate max-w-[126px] text-[#FF914D]">
                  {activeBranch.code} · {activeBranch.shortCity}
                </span>
              </div>
            </a>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="lg:hidden text-[#A6A297] hover:text-[#F2F0E7] p-1 rounded-full cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="flex flex-col gap-6">
            <nav aria-label="Branch Manager navigation" className="flex flex-col gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <a
                    key={item.id}
                    href={`/bm/${item.id}`}
                    aria-current={isActive ? 'page' : undefined}
                    onMouseEnter={() => {
                      if (item.id !== 'dashboard') onPrefetchSubViews?.();
                    }}
                    onFocus={() => {
                      if (item.id !== 'dashboard') onPrefetchSubViews?.();
                    }}
                    onClick={(e) => handleLinkClick(e, item.id)}
                    className={`w-full min-h-[42px] flex items-center justify-between px-3 py-2.5 rounded-2xl text-left transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-[#FF914D] text-[#111111]'
                        : 'text-[#B4B0A5] hover:bg-[#2A2825] hover:text-[#F2F0E7]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={isActive ? 2 : 1.5} />
                      <span className={`font-body text-[14px] ${isActive ? 'font-semibold' : 'font-normal'}`}>
                        {item.label}
                      </span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                          isActive
                            ? 'bg-[#111111] text-[#F5EF00]'
                            : 'bg-[#F5EF00] text-[#111111]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </a>
                );
              })}
            </nav>

            <div className="px-1 pt-4 border-t border-[#2E2C28]">
              <label className="flex flex-col gap-2">
                <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#9A968B]">
                  Active Branch
                </span>
                <select
                  value={activeBranch.code}
                  onChange={(e) => onChangeBranch(e.target.value)}
                  aria-label="Switch active branch"
                  className="w-full rounded-xl border border-[#35332E] bg-[#262421] px-3 py-2 font-body text-[13px] text-[#F2F0E7] focus:border-[#FF914D] focus:outline-none"
                >
                  {branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code} · {b.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* Identity Footer */}
        <div className="pt-4 border-t border-[#292723] flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-headline text-[13px] font-semibold bg-[#2D2B27] text-[#FF914D]">
            {profile.initials}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-body text-[13px] font-medium text-[#F2F0E7] truncate">
              {profile.name}
            </span>
            <span className="font-body text-[11px] text-[#9A968B] truncate">
              {profile.roleLabel}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
