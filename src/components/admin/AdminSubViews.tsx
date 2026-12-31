import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Download,
  Plus,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import {
  ActivityEvent,
  Branch,
  InventoryItem,
  OrganizationSettings,
  StaffMember,
  StockTransfer,
  Transaction,
} from '../../types/ims';
import { downloadCsv } from '../../utils/exportCsv';
import { Modal } from '../common/Modal';

const HEALTH_BADGE: Record<Branch['health'], string> = {
  Optimal: 'bg-[#E3E9C8] text-[#1F2A10]',
  'Low Stock': 'bg-[#FFE1CC] text-[#4A1E04]',
  Critical: 'bg-[#111111] text-[#F5EF00]',
};
const branchStatus = (branch: Branch) =>
  branch.health === 'Critical' ? 'Urgent' : branch.health === 'Low Stock' ? 'Needs Attention' : 'Good';

const INPUT_CLASS =
  'px-4 py-2.5 rounded-2xl border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[14px] text-[#111111] focus:border-[#111111] focus:outline-none';
const SELECT_PILL =
  'px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[13px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none cursor-pointer';
const BTN_SECONDARY =
  'inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] hover:bg-[#E8E5DC] font-body text-[12.5px] font-medium text-[#111111] transition-colors cursor-pointer whitespace-nowrap';
const BTN_PRIMARY =
  'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-[#F5EF00] hover:bg-[#FF914D] hover:text-[#111111] font-body text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap';

/* ---------------- BRANCHES DIRECTORY ---------------- */
export function AdminBranchesView({
  branches,
  searchQuery,
  onAddBranch,
  onInspectBranch,
  onToast,
}: {
  branches: Branch[];
  searchQuery: string;
  onAddBranch: () => void;
  onInspectBranch: (code: string) => void;
  onToast: (msg: string) => void;
}) {
  const [region, setRegion] = useState('ALL');
  const [health, setHealth] = useState('ALL');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((b) => {
      const mR = region === 'ALL' || b.region === region;
      const mH = health === 'ALL' || branchStatus(b) === health;
      const mQ =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.manager.toLowerCase().includes(q);
      return mR && mH && mQ;
    });
  }, [branches, region, health, searchQuery]);

  const exportBranches = () => {
    downloadCsv(
      'vanguard-branches.csv',
      ['Code', 'Branch Name', 'Region', 'Manager', 'Workers', 'Money Earned', 'Target', 'Stock Units', 'Branch Status'],
      filtered.map((b) => [
        b.code,
        b.name,
        b.region,
        b.manager,
        b.staffCount,
        b.monthlySales,
        b.monthlyTarget,
        b.stockUnits,
        branchStatus(b),
      ])
    );
    onToast(`Exported ${filtered.length} branches to CSV`);
  };

  return (
    <section className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden flex flex-col">
      <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
            All Branch Locations
          </h2>
          <p className="font-body text-[13px] text-[#59564E] mt-0.5 tabular-nums">
            {filtered.length} of {branches.length} operational branches shown
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Filter branches by region" className={SELECT_PILL}>
            <option value="ALL">All Regions</option>
            <option value="West">West</option>
            <option value="Central">Central</option>
            <option value="East">East</option>
            <option value="South">South</option>
          </select>
          <select value={health} onChange={(e) => setHealth(e.target.value)} aria-label="Filter branches by status" className={SELECT_PILL}>
            <option value="ALL">All Statuses</option>
            <option value="Good">Good</option>
            <option value="Needs Attention">Needs Attention</option>
            <option value="Urgent">Urgent</option>
          </select>
          <button type="button" onClick={exportBranches} className={BTN_SECONDARY}>
            <Download className="w-4 h-4" strokeWidth={1.6} />
            Export CSV
          </button>
          <button type="button" onClick={onAddBranch} className={BTN_PRIMARY}>
            <Plus className="w-4 h-4" strokeWidth={1.8} />
            Add Branch
          </button>
        </div>
      </header>

      <div className="overflow-x-auto scroll-smooth-touch">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E6E3D9]">
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Code</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Branch</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Region</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Manager</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Staff</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Stock</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Sales</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Branch Status</th>
              <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEAE0]">
            {filtered.map((b) => (
              <tr key={b.code} className="hover:bg-[#F2F0E7]/80 transition-colors">
                <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] whitespace-nowrap">{b.code}</td>
                <td className="px-6 py-4">
                  <div className="font-body text-[14px] font-medium text-[#111111] whitespace-nowrap">{b.name}</div>
                  <div className="font-body text-[12px] text-[#59564E] truncate max-w-[220px]">{b.address}</div>
                </td>
                <td className="px-6 py-4 font-body text-[13px] text-[#59564E] whitespace-nowrap">{b.region}</td>
                <td className="px-6 py-4 font-body text-[13.5px] text-[#111111] whitespace-nowrap">{b.manager}</td>
                <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px]">{b.staffCount}</td>
                <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px]">{b.stockUnits.toLocaleString()}</td>
                <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px] font-semibold">${Math.round(b.monthlySales).toLocaleString()}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${HEALTH_BADGE[b.health]}`}>
                    {branchStatus(b)}
                  </span>
                  {b.lowStockCount > 0 && branchStatus(b) !== 'Good' && <small className="block mt-1 text-[#59564E]">{b.lowStockCount} product{b.lowStockCount === 1 ? '' : 's'} need more stock</small>}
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
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------------- STAFF DIRECTORY ---------------- */
export function AdminStaffView({
  staff,
  branches,
  totalStaffCount,
  searchQuery,
  onAddStaff,
  onUpdateStaff,
  onToast,
}: {
  staff: StaffMember[];
  branches: Branch[];
  totalStaffCount: number;
  searchQuery: string;
  onAddStaff: (payload: {
    name: string;
    email: string;
    role: StaffMember['role'];
    branchCode: string;
    shift: string;
    phone: string;
  }) => void;
  onUpdateStaff: (id: string, patch: Partial<StaffMember>) => void;
  onToast: (msg: string) => void;
}) {
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffMember['role']>('Shift Lead');
  const [branchCode, setBranchCode] = useState(branches[0]?.code || 'BR-004');
  const [shift, setShift] = useState('Opening');
  const [phone, setPhone] = useState('+1 (555) 014-8820');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staff.filter((s) => {
      const mB = branchFilter === 'ALL' || s.branchCode === branchFilter;
      const mQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.branchName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      return mB && mQ;
    });
  }, [staff, branchFilter, searchQuery]);

  const submitStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onAddStaff({ name, email, role, branchCode, shift, phone });
    onToast(`Added ${name.trim()} to staff directory`);
    setName('');
    setEmail('');
    setAddOpen(false);
  };

  return (
    <>
      <section className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden flex flex-col">
        <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
              Staff Directory
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5 tabular-nums">
              {totalStaffCount} total personnel across {branches.length} branches · Showing key roster ({filtered.length})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} aria-label="Filter staff by branch" className={SELECT_PILL}>
              <option value="ALL">All Branches</option>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setAddOpen(true)} className={BTN_PRIMARY}>
              <UserPlus className="w-4 h-4" strokeWidth={1.7} />
              Add Staff
            </button>
          </div>
        </header>

        <div className="overflow-x-auto scroll-smooth-touch">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E3D9]">
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Employee</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Role</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Branch</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Shift</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Status</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE0]">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-[#F2F0E7]/80 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#111111] text-[#F5EF00] flex items-center justify-center font-headline text-[12px] font-semibold shrink-0">
                        {s.initials}
                      </div>
                      <div>
                        <div className="font-body text-[14px] font-medium text-[#111111]">{s.name}</div>
                        <div className="font-body text-[12px] text-[#59564E]">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-body text-[13.5px] text-[#111111]">{s.role}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="font-mono text-[11.5px] text-[#59564E] mr-2">{s.branchCode}</span>
                    <span className="font-body text-[13.5px] text-[#111111]">{s.branchName}</span>
                  </td>
                  <td className="px-6 py-4 font-body text-[13px] text-[#59564E]">{s.shift}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${
                        s.status === 'Active'
                          ? 'bg-[#E3E9C8] text-[#1F2A10]'
                          : s.status === 'On Leave'
                          ? 'bg-[#FFE1CC] text-[#4A1E04]'
                          : 'bg-[#E8E5DC] text-[#59564E]'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        const next = s.status === 'Active' ? 'Inactive' : 'Active';
                        onUpdateStaff(s.id, { status: next });
                        onToast(`${s.name} marked ${next}`);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#ECEAE0] hover:bg-[#111111] hover:text-[#F5EF00] font-body text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      {s.status === 'Active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Staff Member">
        <form onSubmit={submitStaff} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Full Name</span>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Samira Patel" className={INPUT_CLASS} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Email</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="samira.patel@vanguardims.com" className={INPUT_CLASS} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value as StaffMember['role'])} className={INPUT_CLASS}>
                <option value="Branch Manager">Branch Manager</option>
                <option value="Shift Lead">Shift Lead</option>
                <option value="Senior Cashier">Senior Cashier</option>
                <option value="Inventory Clerk">Inventory Clerk</option>
                <option value="Cashier">Cashier</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Shift</span>
              <select value={shift} onChange={(e) => setShift(e.target.value)} className={INPUT_CLASS}>
                <option value="Opening">Opening</option>
                <option value="Mid-day">Mid-day</option>
                <option value="Closing">Closing</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Assigned Branch</span>
            <select value={branchCode} onChange={(e) => setBranchCode(e.target.value)} className={INPUT_CLASS}>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Phone</span>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLASS} />
          </label>
          <footer className="flex justify-end gap-2 pt-4 border-t border-[#E6E3D9]">
            <button type="button" onClick={() => setAddOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Member</button>
          </footer>
        </form>
      </Modal>
    </>
  );
}

/* ---------------- NETWORK SALES LEDGER ---------------- */
export function AdminSalesView({
  transactions,
  branches,
  searchQuery,
  onSelectInvoice,
  onRecordSale,
  onToast,
}: {
  transactions: Transaction[];
  branches: Branch[];
  searchQuery: string;
  onSelectInvoice: (tx: Transaction) => void;
  onRecordSale: () => void;
  onToast: (msg: string) => void;
}) {
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      const mB = branchFilter === 'ALL' || t.branchCode === branchFilter;
      const mP = paymentFilter === 'ALL' || t.payment === paymentFilter;
      const mQ =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.cashier.toLowerCase().includes(q) ||
        t.branchCode.toLowerCase().includes(q);
      return mB && mP && mQ;
    });
  }, [transactions, branchFilter, paymentFilter, searchQuery]);

  const filteredTotal = filtered.reduce(
    (s, t) => s + (t.status === 'Completed' ? t.amount : 0),
    0
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <article className="md:col-span-5 bg-[#FF914D] text-[#111111] rounded-[28px] p-7 pattern-dots-dark">
          <h3 className="font-body text-[13px] font-medium text-[#111111]/85">Visible Revenue</h3>
          <p className="font-headline text-[44px] font-light tracking-[-0.04em] leading-none tabular-nums mt-3">
            ${filteredTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </article>
        <article className="md:col-span-4 bg-[#111111] text-[#F2F0E7] rounded-[28px] p-7">
          <h3 className="font-body text-[13px] font-medium text-[#A6A297]">Transactions Shown</h3>
          <p className="font-headline text-[44px] font-light tracking-[-0.04em] leading-none text-[#F5EF00] tabular-nums mt-3">
            {filtered.length}
          </p>
        </article>
        <article className="md:col-span-3 bg-[#F5EF00] text-[#111111] rounded-[28px] p-7">
          <h3 className="font-body text-[13px] font-medium text-[#111111]/80">Avg. Basket</h3>
          <p className="font-headline text-[40px] font-light tracking-[-0.04em] leading-none tabular-nums mt-3">
            ${filtered.length ? (filteredTotal / filtered.length).toFixed(2) : '0.00'}
          </p>
        </article>
      </section>

      <section className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden">
        <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">Consolidated Sales Ledger</h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">Cross-branch invoice history</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className={SELECT_PILL}>
              <option value="ALL">All Branches</option>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} · {b.shortCity}
                </option>
              ))}
            </select>
            <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className={SELECT_PILL}>
              <option value="ALL">All Payments</option>
              <option value="Card">Card</option>
              <option value="Corporate">Corporate</option>
              <option value="Cash">Cash</option>
            </select>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  'vanguard-sales.csv',
                  ['Invoice', 'Branch', 'Date', 'Time', 'Cashier', 'Items', 'Payment', 'Amount', 'Status'],
                  filtered.map((t) => [t.id, t.branchCode, t.date, t.time, t.cashier, t.items, t.payment, t.amount.toFixed(2), t.status])
                );
                onToast(`Exported ${filtered.length} invoices to CSV`);
              }}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" strokeWidth={1.6} />
              Export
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
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Branch</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Time</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Cashier</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Items</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Payment</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Amount</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE0]">
              {filtered.map((t) => (
                <tr key={t.id} onClick={() => onSelectInvoice(t)} className="hover:bg-[#F2F0E7]/85 transition-colors cursor-pointer">
                  <td className="px-6 py-4 font-mono text-[12.5px] font-medium text-[#111111]">{t.id}</td>
                  <td className="px-6 py-4 font-mono text-[12px] text-[#59564E]">{t.branchCode}</td>
                  <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] tabular-nums">{t.time}</td>
                  <td className="px-6 py-4 font-body text-[14px] text-[#111111]">{t.cashier}</td>
                  <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px]">{t.items}</td>
                  <td className="px-6 py-4 font-body text-[13px] text-[#59564E]">{t.payment}</td>
                  <td className="px-6 py-4 text-right tabular-nums font-mono text-[13px] font-semibold">${t.amount.toFixed(2)}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${
                        t.status === 'Completed'
                          ? 'bg-[#E3E9C8] text-[#1F2A10]'
                          : 'bg-[#FFD8D4] text-[#630C0C]'
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ---------------- NETWORK INVENTORY & TRANSFERS ---------------- */
export function AdminInventoryView({
  inventory,
  transfers,
  branches,
  searchQuery,
  onRestock,
  onApproveTransfer,
  onCreateTransfer,
  onToast,
}: {
  inventory: InventoryItem[];
  transfers: StockTransfer[];
  branches: Branch[];
  searchQuery: string;
  onRestock: (itemId: string, qty?: number) => void;
  onApproveTransfer: (transferId: string) => void;
  onCreateTransfer: (payload: {
    sku: string;
    itemName: string;
    fromBranchCode: string;
    toBranchCode: string;
    qty: number;
  }) => void;
  onToast: (msg: string) => void;
}) {
  const [onlyLow, setOnlyLow] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [fromCode, setFromCode] = useState('BR-002');
  const [toCode, setToCode] = useState('BR-009');
  const [selectedSku, setSelectedSku] = useState('SKU-4092');
  const [transferQty, setTransferQty] = useState(10);

  const uniqueSkus = useMemo(() => {
    const map = new Map<string, string>();
    inventory.forEach((i) => map.set(i.sku, i.name));
    return Array.from(map.entries());
  }, [inventory]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inventory.filter((item) => {
      const mLow = !onlyLow || item.qty < item.minQty;
      const mQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.branchCode.toLowerCase().includes(q);
      return mLow && mQ;
    });
  }, [inventory, onlyLow, searchQuery]);

  const submitTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const itemName = uniqueSkus.find(([s]) => s === selectedSku)?.[1] || selectedSku;
    onCreateTransfer({
      sku: selectedSku,
      itemName,
      fromBranchCode: fromCode,
      toBranchCode: toCode,
      qty: transferQty,
    });
    onToast(`Transfer requested for ${transferQty}× ${selectedSku}`);
    setTransferOpen(false);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Stock Transfers High-Contrast Band */}
      <section className="bg-[#111111] text-[#F2F0E7] rounded-[28px] p-7 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#F2F0E7]">
              Inter-Branch Transfers
            </h2>
            <p className="font-body text-[13px] text-[#A6A297] mt-0.5">
              Approve pending stock reallocations across regions
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTransferOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5EF00] text-[#111111] hover:bg-[#FF914D] font-body text-[12.5px] font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" strokeWidth={1.7} />
            New Transfer
          </button>
        </header>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {transfers.map((tr) => (
            <article
              key={tr.id}
              className="rounded-[22px] p-5 flex flex-col justify-between gap-3 bg-[#1D1C19] border border-[#2D2B27]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] text-[#A6A297]">#{tr.id}</span>
                  <h3 className="font-body text-[14px] font-medium text-[#F2F0E7] mt-0.5">{tr.itemName}</h3>
                </div>
                <span
                  className={`inline-flex px-2.5 py-0.5 rounded-full font-body text-[11px] font-semibold whitespace-nowrap ${
                    tr.status === 'Approved' || tr.status === 'Completed'
                      ? 'bg-[#E3E9C8] text-[#1F2A10]'
                      : 'bg-[#FF914D] text-[#111111]'
                  }`}
                >
                  {tr.status}
                </span>
              </div>
              <p className="font-mono text-[12px] text-[#F5EF00] tabular-nums">
                {tr.qty} units · {tr.fromBranchCode} → {tr.toBranchCode}
              </p>
              <div className="flex items-center justify-between pt-3 border-t border-[#2E2C28]">
                <span className="font-body text-[12px] text-[#A6A297]">{tr.requestedBy}</span>
                {tr.status === 'Pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      onApproveTransfer(tr.id);
                      onToast(`Transfer #${tr.id} approved`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5EF00] text-[#111111] hover:bg-[#FF914D] font-body text-[11.5px] font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2} />
                    Approve
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Network SKU Catalog */}
      <section className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] overflow-hidden">
        <header className="px-7 py-6 border-b border-[#E6E3D9] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
              Network SKU Inventory
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">
              Monitor branch stock quantities and safety thresholds
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#E8E5DC] font-body text-[13px] font-medium text-[#111111] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyLow}
              onChange={(e) => setOnlyLow(e.target.checked)}
              className="rounded border-[#9E9B92] accent-[#111111]"
            />
            Low-stock alerts only
          </label>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E3D9]">
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">SKU</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Item</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Branch</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Category</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Qty / Min</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61]">Status</th>
                <th className="px-6 py-3.5 font-mono text-[11px] uppercase tracking-wider text-[#6D6A61] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE0]">
              {filtered.map((item) => {
                const isLow = item.qty < item.minQty;
                return (
                  <tr key={item.id} className="hover:bg-[#F2F0E7]/80 transition-colors">
                    <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] whitespace-nowrap">{item.sku}</td>
                    <td className="px-6 py-4 font-body text-[14px] font-medium text-[#111111] whitespace-nowrap">{item.name}</td>
                    <td className="px-6 py-4 font-mono text-[12px] text-[#59564E] whitespace-nowrap">{item.branchCode}</td>
                    <td className="px-6 py-4 font-body text-[13px] text-[#59564E] whitespace-nowrap">{item.category}</td>
                    <td className="px-6 py-4 text-right font-mono text-[12.5px] tabular-nums whitespace-nowrap">
                      {item.qty} / {item.minQty}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${
                          isLow ? 'bg-[#FFE1CC] text-[#4A1E04]' : 'bg-[#E3E9C8] text-[#1F2A10]'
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
                          onToast(`Restocked +25 units of ${item.sku} at ${item.branchCode}`);
                        }}
                        className="px-3 py-1.5 rounded-full bg-[#ECEAE0] hover:bg-[#F5EF00] font-body text-[12px] font-medium text-[#111111] transition-colors cursor-pointer"
                      >
                        Restock +25
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Create Stock Transfer">
        <form onSubmit={submitTransfer} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">SKU Item</span>
            <select value={selectedSku} onChange={(e) => setSelectedSku(e.target.value)} className={INPUT_CLASS}>
              {uniqueSkus.map(([sku, name]) => (
                <option key={sku} value={sku}>
                  {sku} · {name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Source Branch</span>
              <select value={fromCode} onChange={(e) => setFromCode(e.target.value)} className={INPUT_CLASS}>
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} · {b.shortCity}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12.5px] font-medium">Destination</span>
              <select value={toCode} onChange={(e) => setToCode(e.target.value)} className={INPUT_CLASS}>
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} · {b.shortCity}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Quantity</span>
            <input type="number" min={1} required value={transferQty} onChange={(e) => setTransferQty(Number(e.target.value))} className={`${INPUT_CLASS} tabular-nums`} />
          </label>
          <footer className="flex justify-end gap-2 pt-4 border-t border-[#E6E3D9]">
            <button type="button" onClick={() => setTransferOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Submit Request</button>
          </footer>
        </form>
      </Modal>
    </div>
  );
}

/* ---------------- REPORTS & AUDIT LOG ---------------- */
export function AdminReportsView({
  branches,
  activities,
  onToast,
}: {
  branches: Branch[];
  activities: ActivityEvent[];
  onToast: (msg: string) => void;
}) {
  const regionSummary = useMemo(() => {
    const map = new Map<string, { branches: number; sales: number; stock: number; target: number }>();
    branches.forEach((b) => {
      const cur = map.get(b.region) || { branches: 0, sales: 0, stock: 0, target: 0 };
      map.set(b.region, {
        branches: cur.branches + 1,
        sales: cur.sales + b.monthlySales,
        stock: cur.stock + b.stockUnits,
        target: cur.target + b.monthlyTarget,
      });
    });
    return Array.from(map.entries())
      .map(([region, stats]) => ({ region, ...stats }))
      .sort((a, b) => b.sales - a.sales);
  }, [branches]);

  const maxSales = regionSummary[0]?.sales || 1;
  const barTones = ['bg-[#FF914D]', 'bg-[#F5EF00]', 'bg-[#111111]', 'bg-[#7A776E]'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <article className="lg:col-span-6 bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] p-7 flex flex-col gap-6">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
              Revenue by Region
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">
              Month-to-date attainment vs. regional target
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadCsv(
                'vanguard-regional-report.csv',
                ['Region', 'Branches', 'MTD Sales', 'Target', 'Stock Units'],
                regionSummary.map((r) => [r.region, r.branches, r.sales, r.target, r.stock])
              );
              onToast('Regional report exported to CSV');
            }}
            className={BTN_SECONDARY}
          >
            <Download className="w-4 h-4" strokeWidth={1.6} />
            CSV
          </button>
        </header>
        <div className="flex flex-col gap-5">
          {regionSummary.map((r, idx) => {
            const widthPct = Math.max(12, Math.round((r.sales / maxSales) * 100));
            const attainment = r.target > 0 ? Math.round((r.sales / r.target) * 100) : 0;
            return (
              <div key={r.region} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-body text-[14px] font-medium text-[#111111]">
                    {r.region}{' '}
                    <span className="font-mono text-[11px] text-[#59564E]">· {r.branches} sites</span>
                  </span>
                  <span className="font-mono text-[12.5px] font-semibold tabular-nums text-[#111111]">
                    ${Math.round(r.sales).toLocaleString()} ({attainment}%)
                  </span>
                </div>
                <div className="w-full h-3.5 rounded-full bg-[#E8E5DC] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barTones[idx] || 'bg-[#111111]'} ${
                      idx === 1 ? 'border border-[#111111]' : ''
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </article>

      <article className="lg:col-span-6 bg-[#E8E5DC] rounded-[28px] p-7 flex flex-col gap-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-[22px] font-normal tracking-tight text-[#111111]">
              Full Audit Log
            </h2>
            <p className="font-body text-[13px] text-[#59564E] mt-0.5">
              Chronological actions across Vanguard IMS
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadCsv(
                'vanguard-audit-log.csv',
                ['Time', 'Source', 'Type', 'Event'],
                activities.map((a) => [a.timestamp, a.sourceCode, a.type, a.message])
              );
              onToast('Audit log exported to CSV');
            }}
            className={BTN_PRIMARY}
          >
            <Download className="w-4 h-4" strokeWidth={1.6} />
            Export
          </button>
        </header>
        <ul className="flex flex-col divide-y divide-[#D6D2C7] max-h-80 overflow-y-auto pr-1">
          {activities.map((a) => (
            <li key={a.id} className="py-3 flex items-start justify-between gap-3">
              <span className="font-body text-[13px] text-[#111111]">{a.message}</span>
              <span className="font-mono text-[11px] text-[#59564E] whitespace-nowrap shrink-0">
                {a.timestamp} · {a.sourceCode}
              </span>
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}

/* ---------------- SETTINGS ---------------- */
export function AdminSettingsView({
  settings,
  onSaveSettings,
  onResetDemoData,
  onToast,
}: {
  settings: OrganizationSettings;
  onSaveSettings: (patch: Partial<OrganizationSettings>) => void;
  onResetDemoData: () => void;
  onToast: (msg: string) => void;
}) {
  const [form, setForm] = useState(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    onToast('Organization settings saved');
  };

  return (
    <section className="max-w-3xl bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] p-8 flex flex-col gap-6">
      <header>
        <h2 className="font-headline text-[24px] font-normal tracking-tight text-[#111111]">
          Organization Settings
        </h2>
        <p className="font-body text-[13px] text-[#59564E] mt-0.5">
          Global inventory rules, reconciliation schedule, and alert preferences
        </p>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Organization Name</span>
          <input type="text" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className={INPUT_CLASS} />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Default Currency</span>
            <select value={form.defaultCurrency} onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })} className={INPUT_CLASS}>
              <option value="USD ($)">USD ($)</option>
              <option value="EUR (€)">EUR (€)</option>
              <option value="GBP (£)">GBP (£)</option>
              <option value="CAD (C$)">CAD (C$)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Sales Tax Rate (%)</span>
            <input type="number" step="0.1" value={form.taxRatePercent} onChange={(e) => setForm({ ...form, taxRatePercent: Number(e.target.value) })} className={`${INPUT_CLASS} tabular-nums`} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Global Low-Stock Threshold</span>
            <input type="number" min={1} value={form.globalLowStockThreshold} onChange={(e) => setForm({ ...form, globalLowStockThreshold: Number(e.target.value) })} className={`${INPUT_CLASS} tabular-nums`} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Auto-Reconciliation Time</span>
            <input type="time" value={form.autoReconcileTime} onChange={(e) => setForm({ ...form, autoReconcileTime: e.target.value })} className={`${INPUT_CLASS} font-mono`} />
          </label>
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <label className="inline-flex items-center gap-2.5 font-body text-[13.5px] cursor-pointer">
            <input type="checkbox" checked={form.emailAlertsEnabled} onChange={(e) => setForm({ ...form, emailAlertsEnabled: e.target.checked })} className="accent-[#111111]" />
            Send critical low-stock email alerts to regional managers
          </label>
          <label className="inline-flex items-center gap-2.5 font-body text-[13.5px] cursor-pointer">
            <input type="checkbox" checked={form.lowStockDigestEnabled} onChange={(e) => setForm({ ...form, lowStockDigestEnabled: e.target.checked })} className="accent-[#111111]" />
            Deliver daily 07:00 consolidated sales digest
          </label>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#E6E3D9]">
          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              onToast('Sample data reset to default values');
            }}
            className={BTN_SECONDARY}
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.6} />
            Reset Sample Data
          </button>
          <button type="submit" className={BTN_PRIMARY}>
            Save Settings
          </button>
        </footer>
      </form>
    </section>
  );
}
