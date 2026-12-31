import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  ClipboardCheck,
  Package,
  ReceiptText,
  Store,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import { ADMIN_CHART_DATA } from '../../data/seedData';
import { ActivityEvent, AdminPage, Branch, ChartPeriod } from '../../types/ims';
import { SalesBarChart } from '../charts/SalesBarChart';

interface MasterAdminDashboardProps {
  branches: Branch[];
  activities: ActivityEvent[];
  searchQuery: string;
  totalOrdersBaseline: number;
  totalStaffCount: number;
  totalLowStockAlerts: number;
  onInspectBranch: (branchCode: string) => void;
  onNavigate: (page: AdminPage) => void;
}

const HEALTH_BADGE: Record<Branch['health'], string> = {
  Optimal: 'bg-[#E3E9C8] text-[#1F2A10]',
  'Low Stock': 'bg-[#FFE1CC] text-[#4A1E04]',
  Critical: 'bg-[#111111] text-[#F5EF00]',
};
const branchStatus = (branch: Branch) =>
  branch.health === 'Critical' ? 'Urgent' : branch.health === 'Low Stock' ? 'Needs Attention' : 'Good';

const ACTIVITY_ICON: Record<ActivityEvent['type'], { Icon: typeof AlertTriangle; tone: string }> = {
  warning: { Icon: AlertTriangle, tone: 'bg-[#FF914D] text-[#111111]' },
  transfer: { Icon: Truck, tone: 'bg-[#F5EF00] text-[#111111]' },
  staff: { Icon: UserPlus, tone: 'bg-[#111111] text-[#F2F0E7]' },
  system: { Icon: ClipboardCheck, tone: 'bg-[#FAF9F5] text-[#111111] border border-[#D6D2C7]' },
  sale: { Icon: ReceiptText, tone: 'bg-[#111111] text-[#F5EF00]' },
  branch: { Icon: Store, tone: 'bg-[#FF914D] text-[#111111]' },
};

const PAGE_SIZE = 5;

export function MasterAdminDashboard({
  branches,
  activities,
  searchQuery,
  totalOrdersBaseline,
  totalStaffCount,
  totalLowStockAlerts,
  onInspectBranch,
  onNavigate,
}: MasterAdminDashboardProps) {
  const [period, setPeriod] = useState<ChartPeriod>('6M');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [page, setPage] = useState(0);

  const totalSales = useMemo(
    () => branches.reduce((sum, b) => sum + b.monthlySales, 0),
    [branches]
  );
  const totalStock = useMemo(
    () => branches.reduce((sum, b) => sum + b.stockUnits, 0),
    [branches]
  );
  const salesDeltaFromSeed = Math.max(0, totalSales - 1482910);

  const managerCount = branches.length;
  const branchStaffCount = Math.max(0, totalStaffCount - managerCount);

  const topBranches = useMemo(() => {
    const sorted = [...branches].sort((a, b) => b.monthlySales - a.monthlySales).slice(0, 5);
    const topMax = sorted[0]?.monthlySales || 1;
    const topSum = sorted.reduce((s, b) => s + b.monthlySales, 0);
    const sharePct = totalSales > 0 ? ((topSum / totalSales) * 100).toFixed(1) : '0.0';
    return { items: sorted, topMax, sharePct };
  }, [branches, totalSales]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((b) => {
      const matchRegion = regionFilter === 'ALL' || b.region === regionFilter;
      const matchQuery =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.manager.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.region.toLowerCase().includes(q);
      return matchRegion && matchQuery;
    });
  }, [branches, regionFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleBranches = filteredBranches.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const chartConfig = ADMIN_CHART_DATA[period];
  const distinctRegions = useMemo(
    () => new Set(branches.map((b) => b.region)).size,
    [branches]
  );

  const leaderBarColors = [
    'bg-[#F5EF00]',
    'bg-[#FF914D]',
    'bg-[#F2F0E7]',
    'bg-[#A6A297]',
    'bg-[#6D6A61]',
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Asymmetric Editorial KPI Composition */}
      <section
        aria-label="Network KPIs"
        className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch"
      >
        {/* Hero Vibrant Orange Card: Overall Sales (MTD) */}
        <article className="relative overflow-hidden md:col-span-12 lg:col-span-5 bg-[#FF914D] text-[#111111] rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 flex flex-col justify-between min-h-[188px] sm:min-h-[218px] pattern-dots-dark">
          {/* Abstract geometric editorial accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -bottom-16 w-48 h-48 rounded-full border-[26px] border-[#111111]/10"
          />
          <header className="relative flex items-center justify-between gap-3">
            <span className="font-body text-[13px] font-medium text-[#111111]/85 flex items-center gap-2">
              <Banknote className="w-4 h-4" strokeWidth={1.6} />
              Overall Sales (MTD)
            </span>
            <span className="font-mono text-[11px] font-semibold bg-[#F5EF00] text-[#111111] px-2.5 py-1 rounded-full tabular-nums">
              +12.4%
            </span>
          </header>

          <div className="relative my-3 sm:my-4">
            <p className="font-headline text-[clamp(2.2rem,5vw,3.25rem)] font-light leading-none tracking-[-0.04em] text-[#111111] tabular-nums">
              ${Math.round(totalSales).toLocaleString()}
            </p>
          </div>

          <footer className="relative flex items-center justify-between gap-3">
            <span className="font-body text-[13px] text-[#111111]/80 tabular-nums">
              {totalOrdersBaseline.toLocaleString()} consolidated orders
            </span>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 rounded-full bg-[#111111] text-[#F2F0E7] px-3.5 py-1.5 font-body text-[12px] font-medium hover:bg-[#262421] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ledger
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </footer>
        </article>

        {/* High-Contrast Deep Black Card: Total Stock & Critical Alerts */}
        <article className="relative overflow-hidden md:col-span-6 lg:col-span-4 bg-[#111111] text-[#F2F0E7] rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 flex flex-col justify-between min-h-[188px] sm:min-h-[218px] pattern-dots-ivory">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-[#FF914D]/15"
          />
          <header className="relative flex items-center justify-between gap-3">
            <span className="font-body text-[13px] font-medium text-[#C8C4B8] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#F5EF00]" strokeWidth={1.6} />
              Total Stock Overview
            </span>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className={`font-mono text-[11px] font-semibold px-2.5 py-1 rounded-full tabular-nums cursor-pointer transition-transform hover:-translate-y-0.5 ${
                totalLowStockAlerts > 0
                  ? 'bg-[#F5EF00] text-[#111111]'
                  : 'bg-[#E3E9C8] text-[#1F2A10]'
              }`}
            >
              {totalLowStockAlerts} alerts
            </button>
          </header>

          <div className="relative my-3 sm:my-4">
            <p className="font-headline text-[clamp(2.2rem,4.5vw,3.25rem)] font-light leading-none tracking-[-0.04em] text-[#F2F0E7] tabular-nums">
              {totalStock.toLocaleString()}
            </p>
          </div>

          <footer className="relative flex items-center justify-between gap-2">
            <span className="font-body text-[13px] text-[#A6A297]">
              94.2% optimal across 1,240 SKUs
            </span>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-[#F5EF00] hover:underline font-body text-[12px] font-medium whitespace-nowrap cursor-pointer"
            >
              Inspect
            </button>
          </footer>
        </article>

        {/* Stacked Asymmetric Duo: Electric Yellow Branches + Warm Paper Staff */}
        <div className="md:col-span-6 lg:col-span-3 flex flex-row sm:flex-col gap-4">
          <article className="flex-1 bg-[#F5EF00] text-[#111111] rounded-[24px] sm:rounded-[28px] px-5 sm:px-6 py-4 sm:py-5 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-[12px] sm:text-[12.5px] font-medium text-[#111111]/85 flex items-center gap-1.5 truncate">
                <Store className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <span className="truncate">Branches</span>
              </span>
              <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold bg-[#111111] text-[#F5EF00] px-2 py-0.5 rounded-full tabular-nums shrink-0">
                +{Math.max(2, branches.length - 16)} Q4
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-2">
              <p className="font-headline text-[clamp(1.9rem,3.5vw,2.5rem)] font-light leading-none tracking-[-0.04em] tabular-nums">
                {branches.length}
              </p>
              <span className="hidden sm:inline font-body text-[12px] text-[#111111]/80 tabular-nums">
                {distinctRegions} regions
              </span>
            </div>
          </article>

          <article className="flex-1 bg-[#FAF9F5] border border-[#DFDCD2] text-[#111111] rounded-[24px] sm:rounded-[28px] px-5 sm:px-6 py-4 sm:py-5 flex flex-col justify-between min-w-0 pattern-lines-subtle">
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-[12px] sm:text-[12.5px] font-medium text-[#59564E] flex items-center gap-1.5 truncate">
                <Users className="w-4 h-4 text-[#111111] shrink-0" strokeWidth={1.6} />
                <span className="truncate">Staff</span>
              </span>
              <span className="font-mono text-[10.5px] sm:text-[11px] font-medium bg-[#E8E5DC] text-[#111111] px-2 py-0.5 rounded-full tabular-nums shrink-0">
                98%
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-2">
              <p className="font-headline text-[clamp(1.9rem,3.5vw,2.5rem)] font-light leading-none tracking-[-0.04em] tabular-nums">
                {totalStaffCount}
              </p>
              <span className="hidden sm:inline font-body text-[12px] text-[#59564E] tabular-nums truncate">
                {managerCount} mgr · {branchStaffCount} team
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* Middle Asymmetric Composition: Sales Chart + Black Leaderboard */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-8 bg-[#FAF9F5] border border-[#DFDCD2] rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 flex flex-col justify-between gap-5 min-w-0">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
                Consolidated Sales Performance
              </h2>
              <p className="font-body text-[13px] text-[#59564E]">{chartConfig.subtitle}</p>
            </div>
            <div
              className="inline-flex rounded-full bg-[#111111] p-1 gap-0.5"
              role="group"
              aria-label="Chart timeframe"
            >
              {(['6M', '30D', '7D'] as ChartPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-3.5 py-1 rounded-full font-mono text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    period === p
                      ? 'bg-[#F5EF00] text-[#111111]'
                      : 'text-[#C8C4B8] hover:text-[#F2F0E7]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </header>

          <SalesBarChart period={period} currentMonthDelta={salesDeltaFromSeed} />

          <footer className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E6E3D9]">
            <div className="flex flex-wrap items-center gap-5 font-body text-[12.5px] text-[#59564E]">
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#F5EF00] border border-[#111111] inline-block" />
                {period === '6M' && salesDeltaFromSeed > 0
                  ? `Current ($${(totalSales / 1000000).toFixed(2)}M)`
                  : chartConfig.currentLabel}
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#FF914D] inline-block" />
                Recent Period
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#111111] inline-block" />
                Prior Months
              </span>
            </div>
            <span className="font-mono text-[12px] font-semibold bg-[#E8E5DC] text-[#111111] px-3 py-1 rounded-full tabular-nums">
              AOV {chartConfig.avgOrderValue}
            </span>
          </footer>
        </article>

        {/* High-Contrast Black Leaderboard Card */}
        <article className="lg:col-span-4 bg-[#111111] text-[#F2F0E7] rounded-[28px] p-7 flex flex-col justify-between gap-5">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-headline text-[21px] font-normal tracking-tight text-[#F2F0E7]">
                Top Branch Leaders
              </h2>
              <p className="font-body text-[12.5px] text-[#A6A297] mt-0.5">
                Monthly revenue share
              </p>
            </div>
            <span className="font-mono text-[11px] font-semibold bg-[#FF914D] text-[#111111] px-2.5 py-0.5 rounded-full">
              TOP 5
            </span>
          </header>

          <div className="flex flex-col gap-4">
            {topBranches.items.map((branch, idx) => {
              const pct = Math.max(12, Math.round((branch.monthlySales / topBranches.topMax) * 100));
              return (
                <button
                  key={branch.code}
                  type="button"
                  onClick={() => onInspectBranch(branch.code)}
                  className="flex flex-col gap-1.5 text-left group cursor-pointer"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex items-baseline gap-2.5 min-w-0">
                      <span className="font-mono text-[11px] text-[#8C887E] tabular-nums">
                        0{idx + 1}
                      </span>
                      <span className="font-body text-[13.5px] text-[#F2F0E7] group-hover:text-[#F5EF00] transition-colors truncate">
                        {branch.name}
                      </span>
                    </span>
                    <span className="font-mono text-[12.5px] text-[#F2F0E7] tabular-nums shrink-0">
                      ${Math.round(branch.monthlySales).toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#24231F] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${leaderBarColors[idx] || 'bg-[#8C887E]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <footer className="pt-4 border-t border-[#262421] flex items-center justify-between gap-3">
            <span className="font-body text-[12px] text-[#A6A297] tabular-nums">
              {topBranches.sharePct}% of total network
            </span>
            <button
              type="button"
              onClick={() => onNavigate('branches')}
              className="font-body text-[12.5px] font-medium text-[#F5EF00] hover:underline cursor-pointer"
            >
              Compare all →
            </button>
          </footer>
        </article>
      </section>

      {/* Bottom Row: Spacious Branch Operations Table + Soft Stone Activity Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-8 bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden flex flex-col">
          <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-[21px] font-normal tracking-tight text-[#111111]">
                Branch Operations Overview
              </h2>
              <p className="font-body text-[13px] text-[#59564E] mt-0.5">
                Money earned, branch managers, and product stock
              </p>
            </div>
            <select
              value={regionFilter}
              onChange={(e) => {
                setRegionFilter(e.target.value);
                setPage(0);
              }}
              aria-label="Filter by region"
              className="px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[13px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Regions</option>
              <option value="West">West</option>
              <option value="Central">Central</option>
              <option value="East">East</option>
              <option value="South">South</option>
            </select>
          </header>

          <div className="w-full overflow-x-auto scroll-smooth-touch flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6E3D9]">
                  <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                    Code
                  </th>
                  <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                    Branch
                  </th>
                  <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                    Manager
                  </th>
                  <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61] text-right">
                    Sales
                  </th>
                  <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                    Branch Status
                  </th>
                  <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61] text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE0]">
                {visibleBranches.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center font-body text-[13px] text-[#59564E]"
                    >
                      No branches match the current search or region filter.
                    </td>
                  </tr>
                ) : (
                  visibleBranches.map((b) => (
                    <tr
                      key={b.code}
                      className="hover:bg-[#F2F0E7]/80 transition-colors duration-150"
                    >
                      <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] whitespace-nowrap">
                        {b.code}
                      </td>
                      <td className="px-6 py-4 font-body text-[14px] font-medium text-[#111111] whitespace-nowrap">
                        {b.name}
                      </td>
                      <td className="px-6 py-4 font-body text-[13.5px] text-[#59564E] whitespace-nowrap">
                        {b.manager}
                      </td>
                      <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px] font-medium text-[#111111] whitespace-nowrap">
                        ${Math.round(b.monthlySales).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${HEALTH_BADGE[b.health]}`}
                        >
                          {branchStatus(b)}
                        </span>
                        {b.lowStockCount > 0 && branchStatus(b) !== 'Good' && <small className="block mt-1 text-[#59564E]">{b.lowStockCount} products need more stock</small>}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectBranch(b.code)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#ECEAE0] hover:bg-[#F5EF00] text-[#111111] font-body text-[12px] font-medium transition-colors cursor-pointer"
                        >
                          Inspect
                          <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <footer className="px-7 py-4 border-t border-[#E6E3D9] flex items-center justify-between gap-3">
            <span className="font-body text-[12.5px] text-[#59564E] tabular-nums">
              Showing {visibleBranches.length} of {filteredBranches.length} branches
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="px-3.5 py-1.5 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[12px] font-medium text-[#111111] hover:bg-[#111111] hover:text-[#F2F0E7] hover:border-[#111111] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Prev
              </button>
              <span className="font-mono text-[11.5px] text-[#59564E] px-1 tabular-nums">
                {safePage + 1}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="px-3.5 py-1.5 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[12px] font-medium text-[#111111] hover:bg-[#111111] hover:text-[#F2F0E7] hover:border-[#111111] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Next
              </button>
            </div>
          </footer>
        </article>

        {/* Soft Stone Editorial Activity Feed */}
        <article className="lg:col-span-4 bg-[#E8E5DC] rounded-[28px] p-7 flex flex-col justify-between gap-5">
          <header className="flex items-center justify-between gap-3">
            <h2 className="font-headline text-[21px] font-normal tracking-tight text-[#111111]">
              Recent Activity
            </h2>
            <span className="font-mono text-[10.5px] font-semibold bg-[#111111] text-[#F5EF00] px-2.5 py-1 rounded-full">
              FEED
            </span>
          </header>

          <ul className="flex flex-col divide-y divide-[#D6D2C7]">
            {activities.slice(0, 4).map((act) => {
              const { Icon, tone } = ACTIVITY_ICON[act.type];
              return (
                <li key={act.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${tone}`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.6} />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <p className="font-body text-[13px] leading-snug text-[#111111]">
                      {act.message}
                    </p>
                    <span className="font-mono text-[11px] text-[#59564E]">
                      {act.timestamp} · {act.sourceCode}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          <footer className="pt-4 border-t border-[#D6D2C7]">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="w-full py-2.5 rounded-full bg-[#111111] text-[#F2F0E7] hover:bg-[#FF914D] hover:text-[#111111] font-body text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              View full audit log
            </button>
          </footer>
        </article>
      </section>
    </div>
  );
}
