import { FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, MapPin, Phone, Plus, RotateCcw, User } from 'lucide-react';
import { Branch, InventoryItem, NotificationItem, PaymentMethod, Region, Transaction } from '../../types/ims';
import { Modal } from '../common/Modal';
import { apiRequest } from '../../utils/api';

const INPUT_CLASS =
  'w-full px-4 py-2.5 rounded-2xl border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[14px] text-[#111111] focus:border-[#111111] focus:outline-none';
const BTN_SECONDARY =
  'px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] hover:bg-[#E8E5DC] font-body text-[13px] font-medium text-[#111111] transition-colors cursor-pointer';
const BTN_PRIMARY =
  'px-5 py-2 rounded-full bg-[#111111] text-[#F5EF00] hover:bg-[#FF914D] hover:text-[#111111] font-body text-[13px] font-semibold transition-colors cursor-pointer';

export function AddBranchModal({
  open,
  suggestedCode,
  onClose,
  onSubmit,
}: {
  open: boolean;
  suggestedCode: string;
  onClose: () => void;
  onSubmit: (payload: { name: string; code: string; region: Region; manager: string; address: string; phone: string }) => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState(suggestedCode);
  const [region, setRegion] = useState<Region>('West');
  const [manager, setManager] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim() || !manager.trim()) return;
    onSubmit({ name, code, region, manager, address, phone });
    setName('');
    setManager('');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Add New Branch">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Branch Name</span>
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Portland Pearl District" className={INPUT_CLASS} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Branch Code</span>
            <input type="text" required value={code} onChange={(e) => setCode(e.target.value)} placeholder={suggestedCode} className={`${INPUT_CLASS} font-mono`} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Region</span>
            <select value={region} onChange={(e) => setRegion(e.target.value as Region)} className={INPUT_CLASS}>
              <option value="West">West</option>
              <option value="Central">Central</option>
              <option value="East">East</option>
              <option value="South">South</option>
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Assigned Branch Manager</span>
          <input type="text" required value={manager} onChange={(e) => setManager(e.target.value)} placeholder="e.g., Jordan Patel" className={INPUT_CLASS} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Branch Address</span>
          <input type="text" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city and postal code" className={INPUT_CLASS} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Contact Number</span>
          <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" className={INPUT_CLASS} />
        </label>
        <footer className="flex items-center justify-end gap-2 pt-4 border-t border-[#E6E3D9]">
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" className={BTN_PRIMARY}>Create Branch</button>
        </footer>
      </form>
    </Modal>
  );
}

export function RecordSaleModal({
  open,
  branches,
  defaultBranchCode,
  allowBranchSelect = false,
  onClose,
  onSubmit,
}: {
  open: boolean;
  branches: Array<Pick<Branch, 'code' | 'name'>>;
  defaultBranchCode: string;
  allowBranchSelect?: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    branchCode: string;
    cashier: string;
    items: number;
    amount: number;
    payment: PaymentMethod;
    productId: string;
  }) => void;
}) {
  const [branchCode, setBranchCode] = useState(defaultBranchCode);
  const [cashier, setCashier] = useState('Sarah Chen');
  const [items, setItems] = useState(1);
  const [amount, setAmount] = useState('420.00');
  const [payment, setPayment] = useState<PaymentMethod>('Card');
  const [products, setProducts] = useState<Array<{ id: string; name: string; code: string; quantity: number; unit: string; selling_price: number; active: number }>>([]);
  const [productId, setProductId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    apiRequest<typeof products>(`/api/products?branch=${encodeURIComponent(allowBranchSelect ? branchCode : defaultBranchCode)}`)
      .then((list) => { const available = list.filter((p) => p.active && p.quantity > 0); setProducts(available); setProductId(available[0]?.id || ''); })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load products.'));
  }, [open, branchCode, defaultBranchCode, allowBranchSelect]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!cashier.trim() || items < 1 || !productId || !numericAmount || numericAmount <= 0) { setError('Choose a product and enter a valid amount and quantity.'); return; }
    setSaving(true); setError('');
    try {
      await onSubmit({ branchCode: allowBranchSelect ? branchCode : defaultBranchCode, cashier, items, amount: numericAmount, payment, productId });
      setAmount(''); onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save this sale.'); }
    finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Record Branch Sale">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {allowBranchSelect && (
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Branch</span>
            <select value={branchCode} onChange={(e) => setBranchCode(e.target.value)} className={INPUT_CLASS}>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Cashier</span>
          <input type="text" required value={cashier} onChange={(e) => setCashier(e.target.value)} className={INPUT_CLASS} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Product</span>
          <select required value={productId} onChange={(e) => setProductId(e.target.value)} className={INPUT_CLASS}>
            <option value="">Choose a product with stock</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.quantity} {product.unit} · ${product.selling_price.toFixed(2)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Quantity</span>
            <input type="number" min={1} required value={items} onChange={(e) => setItems(Number(e.target.value))} className={`${INPUT_CLASS} tabular-nums`} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[12.5px] font-medium">Amount ($)</span>
            <input type="number" step="0.01" min={1} required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="420.00" className={`${INPUT_CLASS} tabular-nums`} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-[12.5px] font-medium">Payment Method</span>
          <select value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)} className={INPUT_CLASS}>
            <option value="Card">Card</option>
            <option value="Corporate">Corporate</option>
            <option value="Cash">Cash</option>
          </select>
        </label>
        {error && <p role="alert" className="rounded-xl bg-[#FFD8D4] px-4 py-3 text-sm text-[#630C0C]">{error}</p>}
        <footer className="flex items-center justify-end gap-2 pt-4 border-t border-[#E6E3D9]">
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" disabled={saving || products.length === 0} className={BTN_PRIMARY}>{saving ? 'Saving…' : 'Save sale'}</button>
        </footer>
      </form>
    </Modal>
  );
}

export function NotificationsPopover({
  open,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onSelectBranch,
  onClose,
}: {
  open: boolean;
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectBranch: (code: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-x-3 top-20 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96 bg-[#FAF9F5] border border-[#DFDCD2] rounded-[24px] shadow-2xl z-40 overflow-hidden animate-popover-in"
      role="dialog"
      aria-label="Notifications"
    >
      <header className="px-5 py-4 border-b border-[#E6E3D9] flex items-center justify-between">
        <span className="font-headline text-[16px] font-medium text-[#111111]">Notifications</span>
        <button type="button" onClick={onMarkAllRead} className="font-body text-[12px] font-medium text-[#111111] bg-[#F5EF00] px-2.5 py-1 rounded-full cursor-pointer">
          Mark all read
        </button>
      </header>
      <ul className="max-h-80 overflow-y-auto divide-y divide-[#ECEAE0]">
        {notifications.map((n) => {
          const Icon = n.severity === 'warning' ? AlertTriangle : n.severity === 'success' ? CheckCircle2 : Info;
          const badgeTone =
            n.severity === 'warning'
              ? 'bg-[#FF914D] text-[#111111]'
              : n.severity === 'success'
              ? 'bg-[#E3E9C8] text-[#1F2A10]'
              : 'bg-[#111111] text-[#F5EF00]';

          return (
            <li
              key={n.id}
              onClick={() => {
                onMarkRead(n.id);
                if (n.branchCode) {
                  onSelectBranch(n.branchCode);
                  onClose();
                }
              }}
              className={`px-5 py-3.5 flex items-start gap-3 cursor-pointer transition-colors hover:bg-[#F2F0E7] ${
                n.read ? 'opacity-60' : ''
              }`}
            >
              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${badgeTone}`}>
                <Icon className="w-3.5 h-3.5" strokeWidth={1.8} />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-body text-[13px] font-medium text-[#111111]">{n.title}</span>
                <p className="font-body text-[12px] text-[#59564E]">{n.detail}</p>
                <span className="font-mono text-[10.5px] text-[#7C7970]">{n.time}</span>
              </div>
            </li>
          );
        })}
      </ul>
      <footer className="px-5 py-2.5 bg-[#E8E5DC] text-right">
        <button type="button" onClick={onClose} className="font-body text-[12px] font-medium text-[#111111] hover:underline cursor-pointer">
          Close
        </button>
      </footer>
    </div>
  );
}

export function InvoiceDetailModal({
  transaction,
  branchName,
  onClose,
  onToggleRefund,
}: {
  transaction: Transaction | null;
  branchName?: string;
  onClose: () => void;
  onToggleRefund: (txId: string) => void;
}) {
  if (!transaction) return null;
  const subtotal = transaction.amount / 1.085;
  const tax = transaction.amount - subtotal;

  return (
    <Modal
      open={Boolean(transaction)}
      onClose={onClose}
      title={`Invoice ${transaction.id}`}
      subtitle={`${branchName || transaction.branchCode} · ${transaction.date} at ${transaction.time}`}
    >
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-4 py-4 border-y border-[#E6E3D9] font-body text-[13px]">
          <div>
            <dt className="text-[#59564E]">Cashier</dt>
            <dd className="font-semibold text-[#111111] mt-0.5">{transaction.cashier}</dd>
          </div>
          <div>
            <dt className="text-[#59564E]">Payment Method</dt>
            <dd className="font-semibold text-[#111111] mt-0.5">{transaction.payment}</dd>
          </div>
          <div>
            <dt className="text-[#59564E]">Items Count</dt>
            <dd className="font-mono font-medium text-[#111111] tabular-nums mt-0.5">{transaction.items} units</dd>
          </div>
          <div>
            <dt className="text-[#59564E]">Status</dt>
            <dd className="mt-0.5">
              <span
                className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  transaction.status === 'Completed' ? 'bg-[#E3E9C8] text-[#1F2A10]' : 'bg-[#FFD8D4] text-[#630C0C]'
                }`}
              >
                {transaction.status}
              </span>
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-2 font-body text-[13.5px]">
          <div className="flex justify-between text-[#59564E]">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">${subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-[#59564E]">
            <span>Estimated Tax (8.5%)</span>
            <span className="font-mono tabular-nums">${tax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-baseline text-[#111111] pt-3 border-t border-[#E6E3D9]">
            <span className="font-medium">Total Paid</span>
            <span className="font-headline text-[28px] font-light tabular-nums">${transaction.amount.toFixed(2)}</span>
          </div>
        </div>

        <footer className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => onToggleRefund(transaction.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D2CEC2] bg-[#F2F0E7] font-body text-[12.5px] font-medium hover:bg-[#E8E5DC] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.7} />
            {transaction.status === 'Completed' ? 'Mark Refunded' : 'Restore Completed'}
          </button>
          <button type="button" onClick={onClose} className={BTN_PRIMARY}>Done</button>
        </footer>
      </div>
    </Modal>
  );
}

export function BranchDetailModal({
  branch,
  inventory,
  transactions,
  onClose,
  onRestock,
  onSelectInvoice,
}: {
  branch: Branch | null;
  inventory: InventoryItem[];
  transactions: Transaction[];
  onClose: () => void;
  onRestock: (itemId: string, qty: number) => void;
  onSelectInvoice: (tx: Transaction) => void;
}) {
  if (!branch) return null;
  const pct = branch.monthlyTarget > 0 ? Math.min(100, Math.round((branch.monthlySales / branch.monthlyTarget) * 100)) : 0;
  const lowStock = inventory.filter((i) => i.qty < i.minQty);
  const recentTx = transactions.slice(0, 4);
  const healthBadge =
    branch.health === 'Critical'
      ? 'bg-[#FFD8D4] text-[#630C0C]'
      : branch.health === 'Low Stock'
      ? 'bg-[#FF914D] text-[#111111]'
      : 'bg-[#E3E9C8] text-[#1F2A10]';

  return (
    <Modal
      open={Boolean(branch)}
      onClose={onClose}
      title={branch.name}
      subtitle={`${branch.code} · ${branch.region} Region`}
      maxWidthClass="max-w-2xl"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E6E3D9]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-body text-[12.5px] text-[#59564E]">
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#111111]" strokeWidth={1.6} />
              {branch.manager}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#111111]" strokeWidth={1.6} />
              {branch.phone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#111111]" strokeWidth={1.6} />
              {branch.address}
            </span>
          </div>
          <span className={`px-2.5 py-1 rounded-full font-body text-[11px] font-semibold ${healthBadge}`}>
            Branch Status: {branch.health === 'Critical' ? 'Urgent' : branch.health === 'Low Stock' ? 'Needs Attention' : 'Good'}
          </span>
        </div>
        {lowStock.length > 0 && <p className="-mt-3 text-sm text-[#59564E]">Needs attention because {lowStock.length} product{lowStock.length === 1 ? ' is' : 's are'} below the stock level.</p>}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#111111] text-[#F2F0E7] p-3.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#F5EF00]">MTD Sales</span>
            <div className="font-headline text-[20px] font-light tabular-nums mt-1">
              ${branch.monthlySales.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-[#F2F0E7] border border-[#E6E3D9] p-3.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#59564E]">Today</span>
            <div className="font-headline text-[20px] font-light tabular-nums mt-1 text-[#111111]">
              ${branch.todaySales.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-[#F2F0E7] border border-[#E6E3D9] p-3.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#59564E]">Staff</span>
            <div className="font-headline text-[20px] font-light tabular-nums mt-1 text-[#111111]">
              {branch.staffCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[#F2F0E7] border border-[#E6E3D9] p-3.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#59564E]">Stock Units</span>
            <div className="font-headline text-[20px] font-light tabular-nums mt-1 text-[#111111]">
              {branch.stockUnits.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between font-body text-[12.5px]">
            <span className="text-[#59564E]">Monthly Target Attainment</span>
            <span className="font-mono font-semibold text-[#111111] tabular-nums">
              {pct}% · ${branch.monthlyTarget.toLocaleString()}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[#E6E3D9] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#FF914D] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {lowStock.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-headline text-[15px] font-medium text-[#111111]">
              Low-Stock Alerts ({lowStock.length})
            </h3>
            <ul className="divide-y divide-[#ECEAE0] rounded-2xl border border-[#E6E3D9] bg-[#F2F0E7] overflow-hidden">
              {lowStock.slice(0, 4).map((item) => (
                <li key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-body text-[13px] font-medium text-[#111111] truncate">{item.name}</div>
                    <div className="font-mono text-[11px] text-[#59564E] tabular-nums">
                      {item.sku} · {item.qty} / {item.minQty} min
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestock(item.id, Math.max(10, item.minQty * 2 - item.qty))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#111111] text-[#F5EF00] hover:bg-[#FF914D] hover:text-[#111111] font-body text-[11.5px] font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-3 h-3" strokeWidth={2} />
                    Restock
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recentTx.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-headline text-[15px] font-medium text-[#111111]">Recent Transactions</h3>
            <ul className="divide-y divide-[#ECEAE0] rounded-2xl border border-[#E6E3D9] bg-[#F2F0E7] overflow-hidden">
              {recentTx.map((tx) => (
                <li
                  key={tx.id}
                  onClick={() => {
                    onClose();
                    onSelectInvoice(tx);
                  }}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#E8E5DC] cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[12px] font-medium text-[#111111]">{tx.id}</div>
                    <div className="font-body text-[11.5px] text-[#59564E]">
                      {tx.cashier} · {tx.date} {tx.time}
                    </div>
                  </div>
                  <span className="font-mono text-[13px] font-semibold text-[#111111] tabular-nums">
                    ${tx.amount.toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <footer className="flex justify-end pt-2 border-t border-[#E6E3D9]">
          <button type="button" onClick={onClose} className={BTN_PRIMARY}>
            Close
          </button>
        </footer>
      </div>
    </Modal>
  );
}
