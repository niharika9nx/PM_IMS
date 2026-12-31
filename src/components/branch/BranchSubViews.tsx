import { useMemo, useState } from 'react';
import { Download, Minus, Plus } from 'lucide-react';
import { Branch, InventoryItem, Transaction, UserProfile } from '../../types/ims';
import { downloadCsv } from '../../utils/exportCsv';
import { Modal } from '../common/Modal';

const INPUT_CLASS =
  'px-4 py-2.5 rounded-2xl border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[14px] text-[#111111] focus:border-[#111111] focus:outline-none';
const SELECT_PILL =
  'px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[13px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none cursor-pointer';
const BTN_SECONDARY =
  'inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] hover:bg-[#E8E5DC] font-body text-[12.5px] font-medium text-[#111111] transition-colors cursor-pointer whitespace-nowrap';
const BTN_PRIMARY =
  'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-[#F5EF00] hover:bg-[#FF914D] hover:text-[#111111] font-body text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap';

/* ---------------- BRANCH SALES LEDGER ---------------- */
export function BranchSalesView({
  branch,
  transactions,
  searchQuery,
  onRecordSale,
  onSelectInvoice,
  onToast,
}: {
  branch: Branch;
  transactions: Transaction[];
  searchQuery: string;
  onRecordSale: () => void;
  onSelectInvoice: (tx: Transaction) => void;
  onToast: (msg: string) => void;
}) {
  const [method, setMethod] = useState('ALL');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      const mM = method === 'ALL' || t.payment === method;
      const mQ = !q || t.id.toLowerCase().includes(q) || t.cashier.toLowerCase().includes(q);
      return mM && mQ;
    });
  }, [transactions, method, searchQuery]);

  const byMethod = useMemo(() => {
    const totals = { Card: 0, Corporate: 0, Cash: 0 };
    transactions.forEach((t) => {
      if (t.status === 'Completed') totals[t.payment] += t.amount;
    });
    return totals;
  }, [transactions]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <article className="md:col-span-5 bg-[#F5EF00] text-[#111111] rounded-[28px] p-7">
          <h3 className="font-body text-[13px] font-medium text-[#111111]/80">Card Payments</h3>
          <p className="font-headline text-[42px] font-light tracking-[-0.04em] leading-none tabular-nums mt-3">
            ${byMethod.Card.toFixed(2)}
          </p>
        </article>
        <article className="md:col-span-4 bg-[#FF914D] text-[#111111] rounded-[28px] p-7 pattern-dots-dark">
          <h3 className="font-body text-[13px] font-medium text-[#111111]/85">Corporate Accounts</h3>
          <p className="font-headline text-[42px] font-light tracking-[-0.04em] leading-none tabular-nums mt-3">
            ${byMethod.Corporate.toFixed(2)}
          </p>
        </article>
        <article className="md:col-span-3 bg-[#111111] text-[#F2F0E7] rounded-[28px] p-7">
          <h3 className="font-body text-[13px] font-medium text-[#A6A297]">Cash Drawer</h3>
          <p className="font-headline text-[38px] font-light tracking-[-0.04em] leading-none text-[#F5EF00] tabular-nums mt-3">
            ${byMethod.Cash.toFixed(2)}
          </p>
        </article>
      </section>

      <section className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden">
        <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
              {branch.name} Sales Ledger
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">
              Complete invoice log for {branch.code}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={SELECT_PILL}>
              <option value="ALL">All Payments</option>
              <option value="Card">Card</option>
              <option value="Corporate">Corporate</option>
              <option value="Cash">Cash</option>
            </select>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  `${branch.code}-sales.csv`,
                  ['Invoice', 'Date', 'Time', 'Cashier', 'Items', 'Payment', 'Amount', 'Status'],
                  filtered.map((t) => [t.id, t.date, t.time, t.cashier, t.items, t.payment, t.amount.toFixed(2), t.status])
                );
                onToast(`Exported ${branch.code} sales to CSV`);
              }}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" strokeWidth={1.6} />
              Export CSV
            </button>
            <button type="button" onClick={onRecordSale} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" strokeWidth={1.8} />
              Record Sale
            </button>
          </div>
        </header>

        <div className="overflow-x-auto scroll-smooth-touch">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E3D9]">
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Invoice</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Time</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Cashier</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Items</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Payment</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Amount</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center font-body text-[13px] text-[#59564E]">
                    No sales recorded for this filter yet.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} onClick={() => onSelectInvoice(t)} className="hover:bg-[#F2F0E7]/85 transition-colors cursor-pointer">
                    <td className="px-6 py-4 font-mono text-[12.5px] font-medium text-[#111111]">{t.id}</td>
                    <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] tabular-nums">{t.time}</td>
                    <td className="px-6 py-4 font-body text-[14px] text-[#111111]">{t.cashier}</td>
                    <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px]">{t.items}</td>
                    <td className="px-6 py-4 font-body text-[13px] text-[#59564E]">{t.payment}</td>
                    <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px] font-semibold">${t.amount.toFixed(2)}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${
                          t.status === 'Completed' ? 'bg-[#E3E9C8] text-[#1F2A10]' : 'bg-[#FFD8D4] text-[#630C0C]'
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
      </section>
    </div>
  );
}

/* ---------------- BRANCH INVENTORY ---------------- */
export function BranchInventoryView({
  branch,
  items,
  searchQuery,
  onAdjustQty,
  onRestock,
  onAddItem,
  onToast,
}: {
  branch: Branch;
  items: InventoryItem[];
  searchQuery: string;
  onAdjustQty: (itemId: string, delta: number) => void;
  onRestock: (itemId: string, qty?: number) => void;
  onAddItem: (payload: {
    sku: string;
    name: string;
    category: InventoryItem['category'];
    branchCode: string;
    qty: number;
    minQty: number;
    unitPrice: number;
  }) => void;
  onToast: (msg: string) => void;
}) {
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [sku, setSku] = useState('SKU-9021');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryItem['category']>('POS Hardware');
  const [qty, setQty] = useState(20);
  const [minQty, setMinQty] = useState(10);
  const [unitPrice, setUnitPrice] = useState(99);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((i) => {
      const mC = categoryFilter === 'ALL' || i.category === categoryFilter;
      const mQ = !q || i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q);
      return mC && mQ;
    });
  }, [items, categoryFilter, searchQuery]);

  const submitItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) return;
    onAddItem({
      sku,
      name,
      category,
      branchCode: branch.code,
      qty,
      minQty,
      unitPrice,
    });
    onToast(`Added ${name.trim()} to ${branch.code} inventory`);
    setName('');
    setAddOpen(false);
  };

  return (
    <>
      <section className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden">
        <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
              {branch.name} Inventory ({branch.code})
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">
              Adjust on-hand counts or trigger instant restocks
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={SELECT_PILL}>
              <option value="ALL">All Categories</option>
              <option value="POS Hardware">POS Hardware</option>
              <option value="Consumables">Consumables</option>
              <option value="Networking">Networking</option>
              <option value="Peripherals">Peripherals</option>
              <option value="Security">Security</option>
            </select>
            <button type="button" onClick={() => setAddOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" strokeWidth={1.8} />
              Add SKU
            </button>
          </div>
        </header>

        <div className="overflow-x-auto scroll-smooth-touch">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E3D9]">
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">SKU</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Product</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Category</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Price</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-center">On Hand</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Status</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Restock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center font-body text-[13px] text-[#59564E]">
                    No SKUs listed for this branch yet. Use &ldquo;Add SKU&rdquo; to track inventory.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const isLow = item.qty < item.minQty;
                  return (
                    <tr key={item.id} className="hover:bg-[#F2F0E7]/80 transition-colors">
                      <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] whitespace-nowrap">{item.sku}</td>
                      <td className="px-6 py-4 font-body text-[14px] font-medium text-[#111111] whitespace-nowrap">{item.name}</td>
                      <td className="px-6 py-4 font-body text-[13px] text-[#59564E] whitespace-nowrap">{item.category}</td>
                      <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px]">${item.unitPrice.toFixed(2)}</td>
                      <td className="px-6 py-4">
                        <div className="inline-flex items-center justify-center gap-2 w-full">
                          <button
                            type="button"
                            onClick={() => onAdjustQty(item.id, -1)}
                            aria-label={`Decrease quantity for ${item.name}`}
                            className="w-7 h-7 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] flex items-center justify-center hover:bg-[#111111] hover:text-[#F5EF00] transition-colors cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono text-[12.5px] tabular-nums min-w-[54px] text-center">
                            {item.qty} / {item.minQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAdjustQty(item.id, 1)}
                            aria-label={`Increase quantity for ${item.name}`}
                            className="w-7 h-7 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] flex items-center justify-center hover:bg-[#111111] hover:text-[#F5EF00] transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${
                            isLow ? 'bg-[#111111] text-[#F5EF00]' : 'bg-[#E3E9C8] text-[#1F2A10]'
                          }`}
                        >
                          {isLow ? 'Low Stock' : 'Optimal'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            onRestock(item.id, 25);
                            onToast(`Restocked +25 units of ${item.name}`);
                          }}
                          className="px-3.5 py-1.5 rounded-full bg-[#FF914D] hover:bg-[#F5EF00] font-body text-[12px] font-semibold text-[#111111] transition-colors cursor-pointer"
                        >
                          +25
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={`Add SKU to ${branch.code}`}>
        <form onSubmit={submitItem} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">SKU Code</span>
              <input type="text" required value={sku} onChange={(e) => setSku(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value as InventoryItem['category'])} className={INPUT_CLASS}>
                <option value="POS Hardware">POS Hardware</option>
                <option value="Consumables">Consumables</option>
                <option value="Networking">Networking</option>
                <option value="Peripherals">Peripherals</option>
                <option value="Security">Security</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Product Name</span>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Dual-Band Handheld Scanner" className={INPUT_CLASS} />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Initial Qty</span>
              <input type="number" min={0} value={qty} onChange={(e) => setQty(Number(e.target.value))} className={`${INPUT_CLASS} tabular-nums`} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Min Qty</span>
              <input type="number" min={1} value={minQty} onChange={(e) => setMinQty(Number(e.target.value))} className={`${INPUT_CLASS} tabular-nums`} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Price ($)</span>
              <input type="number" step="0.01" min={1} value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} className={`${INPUT_CLASS} tabular-nums`} />
            </label>
          </div>
          <footer className="flex justify-end gap-2 pt-4 border-t border-[#E6E3D9]">
            <button type="button" onClick={() => setAddOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save SKU</button>
          </footer>
        </form>
      </Modal>
    </>
  );
}

/* ---------------- BRANCH REPORTS ---------------- */
export function BranchReportsView({
  branch,
  transactions,
  inventory,
  onToast,
}: {
  branch: Branch;
  transactions: Transaction[];
  inventory: InventoryItem[];
  onToast: (msg: string) => void;
}) {
  const cashierStats = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    transactions.forEach((t) => {
      if (t.status !== 'Completed') return;
      const cur = map.get(t.cashier) || { count: 0, total: 0 };
      map.set(t.cashier, { count: cur.count + 1, total: cur.total + t.amount });
    });
    return Array.from(map.entries())
      .map(([cashier, stats]) => ({ cashier, ...stats }))
      .sort((a, b) => b.total - a.total);
  }, [transactions]);

  const inventoryValue = useMemo(
    () => inventory.reduce((sum, i) => sum + i.qty * i.unitPrice, 0),
    [inventory]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <article className="lg:col-span-7 bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] p-7 flex flex-col gap-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
              Cashier Performance
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">
              Today&apos;s recorded sales by associate
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadCsv(
                `${branch.code}-cashier-report.csv`,
                ['Cashier', 'Transactions', 'Total Sales'],
                cashierStats.map((c) => [c.cashier, c.count, c.total.toFixed(2)])
              );
              onToast('Cashier report exported to CSV');
            }}
            className={BTN_SECONDARY}
          >
            <Download className="w-4 h-4" strokeWidth={1.6} />
            CSV
          </button>
        </header>

        <ul className="flex flex-col divide-y divide-[#ECEAE0]">
          {cashierStats.length === 0 ? (
            <li className="py-10 text-center font-body text-[13px] text-[#59564E]">
              No completed sales recorded today.
            </li>
          ) : (
            cashierStats.map((c, idx) => (
              <li key={c.cashier} className="py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] w-7 h-7 rounded-full bg-[#E8E5DC] text-[#111111] flex items-center justify-center font-semibold">
                    0{idx + 1}
                  </span>
                  <div>
                    <div className="font-body text-[14px] font-medium text-[#111111]">{c.cashier}</div>
                    <div className="font-body text-[12px] text-[#59564E] tabular-nums">{c.count} transactions</div>
                  </div>
                </div>
                <span className="font-mono text-[14px] font-semibold text-[#111111] tabular-nums">
                  ${c.total.toFixed(2)}
                </span>
              </li>
            ))
          )}
        </ul>
      </article>

      <article className="lg:col-span-5 bg-[#111111] text-[#F2F0E7] rounded-[28px] p-7 flex flex-col justify-between gap-6">
        <header>
          <span className="font-mono text-[11px] bg-[#FF914D] text-[#111111] px-2.5 py-1 rounded-full font-semibold">
            {branch.code}
          </span>
          <h2 className="font-headline text-[24px] font-light tracking-tight text-[#F2F0E7] mt-4">
            {branch.name} Summary
          </h2>
          <p className="font-body text-[13px] text-[#A6A297]">{branch.region} region</p>
        </header>
        <dl className="grid grid-cols-2 gap-5">
          <div>
            <dt className="font-body text-[12px] text-[#A6A297]">Monthly Target</dt>
            <dd className="font-headline text-[28px] font-light tabular-nums mt-1">
              ${branch.monthlyTarget.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="font-body text-[12px] text-[#A6A297]">MTD Attainment</dt>
            <dd className="font-headline text-[28px] font-light text-[#F5EF00] tabular-nums mt-1">
              {branch.monthlyTarget > 0
                ? `${((branch.monthlySales / branch.monthlyTarget) * 100).toFixed(1)}%`
                : '0%'}
            </dd>
          </div>
          <div>
            <dt className="font-body text-[12px] text-[#A6A297]">Tracked Stock Value</dt>
            <dd className="font-headline text-[28px] font-light tabular-nums mt-1">
              ${Math.round(inventoryValue).toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="font-body text-[12px] text-[#A6A297]">Active Team</dt>
            <dd className="font-headline text-[28px] font-light tabular-nums mt-1">
              {branch.staffCount} staff
            </dd>
          </div>
        </dl>
      </article>
    </div>
  );
}

/* ---------------- BRANCH MANAGER PROFILE ---------------- */
export function BranchProfileView({
  branch,
  profile,
  onSaveProfile,
  onToast,
}: {
  branch: Branch;
  profile: UserProfile;
  onSaveProfile: (patch: Partial<UserProfile>) => void;
  onToast: (msg: string) => void;
}) {
  const [form, setForm] = useState(profile);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(form);
    onToast('Branch manager profile updated');
  };

  return (
    <section className="max-w-3xl bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] p-8 flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E6E3D9]">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#FF914D] text-[#111111] flex items-center justify-center font-headline text-[20px] font-semibold">
            {profile.initials}
          </div>
          <div>
            <h2 className="font-headline text-[24px] font-normal tracking-tight text-[#111111]">{profile.name}</h2>
            <p className="font-body text-[13px] text-[#59564E]">
              {profile.roleLabel} · {branch.name} ({branch.code})
            </p>
          </div>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Display Name</span>
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={INPUT_CLASS} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Email Address</span>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={INPUT_CLASS} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Phone</span>
            <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={INPUT_CLASS} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Shift Preference</span>
            <input type="text" value={form.shiftPreference} onChange={(e) => setForm({ ...form, shiftPreference: e.target.value })} className={INPUT_CLASS} />
          </label>
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <label className="inline-flex items-center gap-2.5 font-body text-[13.5px] cursor-pointer">
            <input type="checkbox" checked={form.notifyLowStock} onChange={(e) => setForm({ ...form, notifyLowStock: e.target.checked })} className="accent-[#111111]" />
            Receive immediate low-stock notifications for {branch.code}
          </label>
          <label className="inline-flex items-center gap-2.5 font-body text-[13.5px] cursor-pointer">
            <input type="checkbox" checked={form.notifyDailySummary} onChange={(e) => setForm({ ...form, notifyDailySummary: e.target.checked })} className="accent-[#111111]" />
            Receive end-of-shift sales reconciliation summary
          </label>
        </div>

        <footer className="flex justify-end pt-5 border-t border-[#E6E3D9]">
          <button type="submit" className={BTN_PRIMARY}>Save Profile</button>
        </footer>
      </form>
    </section>
  );
}
