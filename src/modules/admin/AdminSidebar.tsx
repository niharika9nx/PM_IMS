import {
  BarChart3,
  Building2,
  FileText,
  LayoutDashboard,
  Package,
  ReceiptText,
  Settings,
  Store,
  Users,
  X,
} from 'lucide-react';
import { AdminPage, UserProfile } from '../../types/ims';

interface AdminSidebarProps {
  activePage: AdminPage;
  branchCount: number;
  staffTotal: number;
  networkLowStockCount: number;
  profile: UserProfile;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (page: AdminPage) => void;
  onPrefetchSubViews?: () => void;
}

export function AdminSidebar({
  activePage,
  branchCount,
  staffTotal,
  networkLowStockCount,
  profile,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onPrefetchSubViews,
}: AdminSidebarProps) {
  const navItems: {
    id: AdminPage;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeStyle?: 'muted' | 'warning';
  }[] = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'branches', label: 'Branches', icon: Store, badge: branchCount, badgeStyle: 'muted' },
    { id: 'staff', label: 'Workers', icon: Users, badge: staffTotal, badgeStyle: 'muted' },
    { id: 'sales', label: 'Sales', icon: ReceiptText },
    {
      id: 'inventory',
      label: 'Products & Stock',
      icon: Package,
      badge: networkLowStockCount,
      badgeStyle: 'warning',
    },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'entries', label: 'Daily Entries', icon: ReceiptText },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, page: AdminPage) => {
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
        className={`fixed lg:sticky lg:top-0 inset-y-0 left-0 z-40 w-[240px] lg:w-[232px] max-w-[82vw] shrink-0 h-[100dvh] bg-[#111111] text-[#F2F0E7] flex flex-col justify-between transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] p-4 will-change-transform ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0 lg:shadow-none'
        }`}
      >
        <div className="flex flex-col gap-7 overflow-y-auto">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-1 pt-1">
            <a
              href="/admin/dashboard"
              onClick={(e) => handleLinkClick(e, 'dashboard')}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-[#F5EF00] text-[#111111]">
                <Building2 className="w-[18px] h-[18px]" strokeWidth={1.6} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-[17px] font-medium tracking-tight text-[#F2F0E7] leading-tight whitespace-nowrap">
                  Vanguard
                </span>
                <span className="font-mono text-[11px] truncate max-w-[126px] text-[#F5EF00]">
                  MASTER ADMIN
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

          {/* Primary Navigation */}
          <nav aria-label="Master Admin navigation" className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={`/admin/${item.id}`}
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
                      ? 'bg-[#F5EF00] text-[#111111]'
                      : 'text-[#B4B0A5] hover:bg-[#22211E] hover:text-[#F2F0E7]'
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
                      className={`tabular-nums font-mono text-[11px] px-2 py-0.5 rounded-full ${
                        item.badgeStyle === 'warning'
                          ? isActive
                            ? 'bg-[#111111] text-[#F5EF00]'
                            : 'bg-[#FF914D] text-[#111111] font-semibold'
                          : isActive
                          ? 'text-[#111111]/75'
                          : 'text-[#8C887E]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Identity Footer */}
        <div className="pt-4 border-t border-[#292723] flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-headline text-[13px] font-semibold bg-[#262421] text-[#F5EF00]">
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
