import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Banknote, Calendar, Package } from 'lucide-react';
import { BRANCH_TREND_BASE } from '../../data/seedData';
import { Branch, BranchPage, InventoryItem, Transaction } from '../../types/ims';
import { SalesTrendChart } from '../charts/SalesTrendChart';

interface BranchManagerDashboardProps {
  branch: Branch;
  lowStockItems: InventoryItem[];
  transactions: Transaction[];
  branchOrdersBaseline: number;
  searchQuery: string;
  onRestock: (itemId: string, qty?: number) => void;
  onNavigate: (page: BranchPage) => void;
  onSelectInvoice: (tx: Transaction) => void;
  onToast: (msg: string) => void;
}

const PAGE_SIZE = 5;

export function BranchManagerDashboard({
  branch,
  lowStockItems,
  transactions,
  branchOrdersBaseline,
  searchQuery,
  onRestock,
  onNavigate,
  onSelectInvoice,
  onToast,
}: BranchManagerDashboardProps) {
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [page, setPage] = useState(0);

  const targetPct =
    branch.monthlyTarget > 0
      ? Math.min(100, Math.round((branch.monthlySales / branch.monthlyTarget) * 1000) / 10)
      : 0;

  const trendPoints = useMemo(() => {
    const scale = branch.code === 'BR-004' ? 1 : Math.max(0.2, branch.todaySales / 14820);
    return BRANCH_TREND_BASE.map((pt, idx) => {
      if (idx === BRANCH_TREND_BASE.length - 1) {
        return {
          ...pt,
          revenue: Math.round(branch.todaySales),
          transactions: branch.todayTxCount,
        };
      }
      return {
        ...pt,
        revenue: Math.round(pt.revenue * scale),
        transactions: Math.max(1, Math.round(pt.transactions * scale)),
      };
    });
  }, [branch.code, branch.todaySales, branch.todayTxCount]);

  const sevenDayAvg = useMemo(() => {
    const sum = trendPoints.reduce((acc, p) => acc + p.revenue, 0);
    return Math.round(sum / trendPoints.length);
  }, [trendPoints]);

  const filteredTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      const mPay = paymentFilter === 'ALL' || t.payment === paymentFilter;
      const mQuery =
        !q || t.id.toLowerCase().includes(q) || t.cashier.toLowerCase().includes(q);
      return mPay && mQuery;
    });
  }, [transactions, paymentFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredTx.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleTx = filteredTx.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const displayLowCount = lowStockItems.length;
  const totalTxFooter =
    branch.code === 'BR-004'
      ? branchOrdersBaseline + Math.min(5, transactions.length)
      : filteredTx.length;

  return (
    <div className="flex flex-col gap-6">
      {/* Asymmetric Branch Floor KPI Composition (Electric Yellow + Orange led) */}
      <section
        aria-label="Branch KPIs"
        className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch"
      >
        {/* Hero Electric Yellow Card: Today's Sales */}
        <article className="relative overflow-hidden md:col-span-12 lg:col-span-5 bg-[#F5EF00] text-[#111111] rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 flex flex-col justify-between min-h-[188px] sm:min-h-[214px] pattern-lines-subtle">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 w-40 h-40 rounded-full border-[22px] border-[#111111]/8"
          />
          <header className="relative flex items-center justify-between gap-3">
            <span className="font-body text-[13px] font-medium text-[#111111]/85 flex items-center gap-2">
              <Calendar className="w-4 h-4" strokeWidth={1.6} />
              Today&apos;s Sales
            </span>
            <span className="font-mono text-[11px] font-semibold bg-[#111111] text-[#F5EF00] px-2.5 py-1 rounded-full tabular-nums">
              +8.6%
            </span>
          </header>

          <div className="relative my-3 sm:my-4">
            <p className="font-headline text-[clamp(2.2rem,5vw,3.25rem)] font-light leading-none tracking-[-0.04em] text-[#111111] tabular-nums">
              ${Math.round(branch.todaySales).toLocaleString()}
            </p>
          </div>

          <footer className="relative flex items-center justify-between gap-3">
            <span className="font-body text-[13px] text-[#111111]/80 tabular-nums">
              {branch.todayTxCount} branch transactions today
            </span>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 rounded-full bg-[#111111] text-[#F2F0E7] px-3.5 py-1.5 font-body text-[12px] font-medium hover:bg-[#262421] transition-colors cursor-pointer"
            >
              Sales
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </footer>
        </article>

        {/* Vibrant Orange Card: Monthly Sales & Target Progress */}
        <article className="relative overflow-hidden md:col-span-6 lg:col-span-4 bg-[#FF914D] text-[#111111] rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 flex flex-col justify-between min-h-[188px] sm:min-h-[214px] pattern-dots-dark">
          <header className="relative flex items-center justify-between gap-3">
            <span className="font-body text-[13px] font-medium text-[#111111]/85 flex items-center gap-2">
              <Banknote className="w-4 h-4" strokeWidth={1.6} />
              Monthly Sales
            </span>
            <span className="font-mono text-[11px] font-semibold bg-[#111111] text-[#F2F0E7] px-2.5 py-1 rounded-full tabular-nums">
              {targetPct.toFixed(1)}%
            </span>
          </header>

          <div className="relative my-3">
            <p className="font-headline text-[clamp(2.1rem,4.5vw,3rem)] font-light leading-none tracking-[-0.04em] text-[#111111] tabular-nums">
              ${Math.round(branch.monthlySales).toLocaleString()}
            </p>
          </div>

          <footer className="relative flex flex-col gap-2">
            <div className="w-full h-2.5 rounded-full bg-[#111111]/18 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#111111] transition-all duration-300"
                style={{ width: `${targetPct}%` }}
              />
            </div>
            <span className="font-body text-[12.5px] text-[#111111]/85 tabular-nums">
              Target: ${branch.monthlyTarget.toLocaleString()} for December
            </span>
          </footer>
        </article>

        {/* Stacked Duo: Stock Levels (Ivory) + Low-Stock Alert (High-Contrast Black) */}
        <div className="md:col-span-6 lg:col-span-3 flex flex-row sm:flex-col gap-4">
          <article className="flex-1 bg-[#FAF9F5] border border-[#DFDCD2] text-[#111111] rounded-[24px] sm:rounded-[28px] px-5 sm:px-6 py-4 sm:py-5 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-[12px] sm:text-[12.5px] font-medium text-[#59564E] flex items-center gap-1.5 truncate">
                <Package className="w-4 h-4 text-[#111111] shrink-0" strokeWidth={1.6} />
                <span className="truncate">Stock</span>
              </span>
              <span className="font-mono text-[10.5px] font-semibold bg-[#E3E9C8] text-[#1F2A10] px-2 py-0.5 rounded-full shrink-0">
                {branch.health === 'Critical' ? 'Review' : 'OK'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-2">
              <p className="font-headline text-[clamp(1.85rem,3.5vw,2.35rem)] font-light leading-none tracking-[-0.04em] tabular-nums">
                {branch.stockUnits.toLocaleString()}
              </p>
              <span className="hidden sm:inline font-body text-[12px] text-[#59564E] tabular-nums">
                {branch.activeSkus} SKUs
              </span>
            </div>
          </article>

          <article className="flex-1 bg-[#111111] text-[#F2F0E7] rounded-[24px] sm:rounded-[28px] px-5 sm:px-6 py-4 sm:py-5 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-[12px] sm:text-[12.5px] font-medium text-[#C8C4B8] flex items-center gap-1.5 truncate">
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 ${displayLowCount > 0 ? 'text-[#F5EF00]' : 'text-[#E3E9C8]'}`}
                  strokeWidth={1.6}
                />
                <span className="truncate">Alerts</span>
              </span>
              <span
                className={`font-mono text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                  displayLowCount > 0
                    ? 'bg-[#FF914D] text-[#111111]'
                    : 'bg-[#E3E9C8] text-[#1F2A10]'
                }`}
              >
                {displayLowCount > 0 ? 'Action' : 'Clear'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-2">
              <p className="font-headline text-[clamp(1.85rem,3.5vw,2.35rem)] font-light leading-none tracking-[-0.04em] text-[#F5EF00] tabular-nums">
                {displayLowCount}
              </p>
              <span className="hidden sm:inline font-body text-[12px] text-[#A6A297]">
                Low stock
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* Trends Chart + High-Contrast Black Restock Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-8 bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] p-7 flex flex-col justify-between gap-5">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
                {branch.name} Sales Trends
              </h2>
              <p className="font-body text-[13px] text-[#59564E]">
                Daily revenue performance (Dec 24 – Dec 30)
              </p>
            </div>
            <span className="font-mono text-[11.5px] font-semibold text-[#111111] bg-[#F5EF00] px-3 py-1 rounded-full tabular-nums">
              7-DAY AVG ${sevenDayAvg.toLocaleString()}
            </span>
          </header>

          <SalesTrendChart points={trendPoints} />
        </article>

        <article className="lg:col-span-4 bg-[#111111] text-[#F2F0E7] rounded-[28px] p-7 flex flex-col justify-between gap-5">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-headline text-[21px] font-normal tracking-tight text-[#F2F0E7]">
                Restock Queue
              </h2>
              <p className="font-body text-[12.5px] text-[#A6A297] mt-0.5">
                Immediate branch replenishment
              </p>
            </div>
            <span className="w-9 h-9 rounded-full bg-[#FF914D] text-[#111111] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
            </span>
          </header>

          {lowStockItems.length === 0 ? (
            <div className="py-10 text-center font-body text-[13px] text-[#A6A297]">
              All branch SKUs are currently above safety thresholds.
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-[#262421]">
              {lowStockItems.map((item) => (
                <li
                  key={item.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-body text-[13.5px] font-medium text-[#F2F0E7] truncate">
                      {item.name}
                    </span>
                    <span className="font-mono text-[11px] text-[#FF914D] tabular-nums mt-0.5">
                      {item.sku} · {item.qty} / {item.minQty} min
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestock(item.id, 25);
                      onToast(`Restocked +25 units of ${item.name}`);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#F5EF00] text-[#111111] hover:bg-[#FF914D] font-body text-[12px] font-semibold shrink-0 cursor-pointer transition-colors"
                  >
                    Restock
                  </button>
                </li>
              ))}
            </ul>
          )}

          <footer className="pt-4 border-t border-[#262421]">
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="font-body text-[12.5px] font-medium text-[#F5EF00] hover:underline cursor-pointer"
            >
              Open branch inventory →
            </button>
          </footer>
        </article>
      </section>

      {/* Spacious Recent Branch Transactions Table */}
      <section className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden flex flex-col">
        <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[21px] font-normal tracking-tight text-[#111111]">
              Recent Branch Transactions
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">
              Sales recorded at {branch.name} ({branch.code})
            </p>
          </div>
          <select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by payment method"
            className="px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[13px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Payments</option>
            <option value="Card">Card</option>
            <option value="Corporate">Corporate</option>
            <option value="Cash">Cash</option>
          </select>
        </header>

        <div className="w-full overflow-x-auto scroll-smooth-touch">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E3D9]">
                <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                  Invoice ID
                </th>
                <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                  Time
                </th>
                <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                  Cashier
                </th>
                <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61] text-right">
                  Items
                </th>
                <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                  Payment
                </th>
                <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61] text-right">
                  Amount
                </th>
                <th className="px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#6D6A61]">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE0]">
              {visibleTx.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center font-body text-[13px] text-[#59564E]"
                  >
                    No transactions match the current filter.
                  </td>
                </tr>
              ) : (
                visibleTx.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => onSelectInvoice(t)}
                    className="hover:bg-[#F2F0E7]/85 transition-colors duration-150 cursor-pointer"
                  >
                    <td className="px-6 py-4 font-mono text-[12.5px] font-medium text-[#111111] whitespace-nowrap">
                      {t.id}
                    </td>
                    <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] tabular-nums whitespace-nowrap">
                      {t.time}
                    </td>
                    <td className="px-6 py-4 font-body text-[14px] text-[#111111] whitespace-nowrap">
                      {t.cashier}
                    </td>
                    <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px] text-[#111111] whitespace-nowrap">
                      {t.items}
                    </td>
                    <td className="px-6 py-4 font-body text-[13px] text-[#59564E] whitespace-nowrap">
                      {t.payment}
                    </td>
                    <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px] font-semibold text-[#111111] whitespace-nowrap">
                      ${t.amount.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${
                          t.status === 'Completed'
                            ? 'bg-[#E3E9C8] text-[#1F2A10]'
                            : 'bg-[#FFD8D4] text-[#630C0C]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="px-7 py-4 border-t border-[#E6E3D9] flex items-center justify-between gap-3">
          <span className="font-body text-[12.5px] text-[#59564E] tabular-nums">
            Showing {visibleTx.length} of {totalTxFooter} transactions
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
      </section>
    </div>
  );
}
