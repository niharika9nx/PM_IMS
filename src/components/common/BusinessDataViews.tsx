import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Download, FileText, LoaderCircle, PackagePlus, Printer, RefreshCw, Upload } from 'lucide-react';
import { Branch } from '../../types/ims';
import { ApiUser, apiRequest, jsonBody } from '../../utils/api';

const PANEL = 'rounded-2xl border border-[#DFDCD2] bg-[#FAF9F5] p-5 sm:p-6';
const INPUT = 'w-full rounded-xl border border-[#D2CEC2] bg-white px-3.5 py-3 text-sm focus:border-[#111111] focus:outline-none';
const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 py-2.5 text-sm font-semibold text-[#F5EF00] hover:bg-[#FF914D] hover:text-[#111111] disabled:opacity-50';
type BranchOption = Pick<Branch, 'code' | 'name'>;
type ProductRow = { id: string; code: string; name: string; category: string; branch_code?: string; quantity: number; unit: string; purchase_price: number; selling_price: number; low_stock_limit: number; active: number; image_url: string };
type MovementRow = { id: string; product_name: string; product_code: string; branch_code: string; movement_type: string; quantity: number; before_quantity: number; after_quantity: number; user_name: string; created_at: string };
type Props = { branches: BranchOption[]; activeBranchCode: string; user: ApiUser; onToast: (message: string) => void };

function ErrorMessage({ text }: { text: string }) { return text ? <p role="alert" className="rounded-xl bg-[#FFD8D4] px-4 py-3 text-sm text-[#630C0C]">{text}</p> : null; }
function Busy({ busy }: { busy: boolean }) { return busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null; }
function branchScope(user: ApiUser, selected: string) { return user.role === 'Main Admin' ? selected : user.branchCode || ''; }

export function ProductsStockView({ branches, activeBranchCode, user, onToast }: Props) {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [branch, setBranch] = useState(branchScope(user, activeBranchCode));
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [movements, setMovements] = useState<MovementRow[] | null>(null);
  const [newProduct, setNewProduct] = useState({ code: '', name: '', category: '', purchase_price: '', selling_price: '', unit: 'each', low_stock_limit: '5', image_url: '' });
  const [stock, setStock] = useState({ product_id: '', quantity: '1', note: '' });
  const [transfer, setTransfer] = useState({ product_id: '', from_branch: branch, to_branch: '', quantity: '1' });

  async function load() {
    setBusy(true); setError('');
    try { setRows(await apiRequest<ProductRow[]>(`/api/products${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load products.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, [branch]);
  useEffect(() => { if (user.role === 'Main Admin' && branch && !branches.some((item) => item.code === branch)) setBranch(branches[0]?.code || ''); }, [branches, branch, user.role]);
  const shown = useMemo(() => rows.filter((p) => `${p.name} ${p.code} ${p.category}`.toLowerCase().includes(query.toLowerCase())), [rows, query]);
  async function addProduct(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    if (!branch) { setBusy(false); setError('Choose one branch before saving a product.'); return; }
    try {
      const body = { ...newProduct, purchase_price: Number(newProduct.purchase_price), selling_price: Number(newProduct.selling_price), low_stock_limit: Number(newProduct.low_stock_limit), active: true, branch_code: branch };
      await apiRequest(editingId ? `/api/products/${editingId}` : '/api/products', { method: editingId ? 'PATCH' : 'POST', body: jsonBody(body) });
      setEditingId(null);
      setNewProduct({ code: '', name: '', category: '', purchase_price: '', selling_price: '', unit: 'each', low_stock_limit: '5', image_url: '' });
      onToast('Product saved.'); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the product.'); }
    finally { setBusy(false); }
  }
  async function setProductActive(product: ProductRow, active: boolean) {
    try {
      await apiRequest(`/api/products/${product.id}`, { method: 'PATCH', body: jsonBody({ ...product, active }) });
      onToast(active ? 'Product turned back on.' : 'Product deactivated.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update this product.'); }
  }
  async function receiveStock(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    if (!branch) { setBusy(false); setError('Choose one branch before adding stock.'); return; }
    try { await apiRequest('/api/stock/receive', { method: 'POST', body: jsonBody({ ...stock, quantity: Number(stock.quantity), branch_code: branch }) }); setStock({ product_id: '', quantity: '1', note: '' }); onToast('Stock added.'); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not add stock.'); }
    finally { setBusy(false); }
  }
  async function moveStock(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try { await apiRequest('/api/stock/transfer', { method: 'POST', body: jsonBody({ ...transfer, quantity: Number(transfer.quantity) }) }); onToast('Stock moved to the other branch.'); setTransfer({ ...transfer, quantity: '1' }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not transfer stock.'); }
    finally { setBusy(false); }
  }
  async function showMovements() {
    try { setMovements(await apiRequest<MovementRow[]>(`/api/stock/movements${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load stock history.'); }
  }
  const canManage = user.role !== 'Worker';
  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-headline text-2xl">Products &amp; Stock</h2><p className="mt-1 text-sm text-[#59564E]">See stock, add new goods and move stock between branches.</p></div>
      {user.role === 'Main Admin' && <label className="min-w-52 text-sm">Branch<select className={`${INPUT} mt-1`} value={branch} onChange={(e) => { setBranch(e.target.value); setTransfer((v) => ({ ...v, from_branch: e.target.value })); }}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>}
    </div>
    <ErrorMessage text={error} />
    {user.role === 'Main Admin' && !branch && <p className="rounded-xl bg-[#FFE1CC] px-4 py-3 text-sm">Choose one branch above to add a product or stock.</p>}
    <div className="grid gap-5 xl:grid-cols-2">
      {canManage && <form onSubmit={addProduct} className={`${PANEL} space-y-3`}><h3 className="font-headline text-xl">{editingId ? 'Edit product' : 'Add a product'}</h3><div className="grid gap-3 sm:grid-cols-2"><input className={INPUT} required placeholder="Product name" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} /><input className={INPUT} required placeholder="Product code" value={newProduct.code} onChange={(e) => setNewProduct({ ...newProduct, code: e.target.value })} /><input className={INPUT} required placeholder="Category" value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} /><input className={INPUT} required placeholder="Unit (for example: box)" value={newProduct.unit} onChange={(e) => setNewProduct({ ...newProduct, unit: e.target.value })} /><input className={INPUT} required min="0" step="0.01" type="number" placeholder="Purchase price" value={newProduct.purchase_price} onChange={(e) => setNewProduct({ ...newProduct, purchase_price: e.target.value })} /><input className={INPUT} required min="0" step="0.01" type="number" placeholder="Selling price" value={newProduct.selling_price} onChange={(e) => setNewProduct({ ...newProduct, selling_price: e.target.value })} /><input className={INPUT} required min="0" type="number" placeholder="Warn me when stock is below" value={newProduct.low_stock_limit} onChange={(e) => setNewProduct({ ...newProduct, low_stock_limit: e.target.value })} /><input className={INPUT} placeholder="Image link (optional)" value={newProduct.image_url} onChange={(e) => setNewProduct({ ...newProduct, image_url: e.target.value })} /></div><div className="flex gap-2"><button className={BUTTON} disabled={busy || (!branch && !editingId)}><Busy busy={busy} />{editingId ? 'Save changes' : 'Save product'}</button>{editingId && <button type="button" className="rounded-full border border-[#D2CEC2] px-4" onClick={() => setEditingId(null)}>Cancel</button>}</div></form>}
      <form onSubmit={receiveStock} className={`${PANEL} space-y-3`}><h3 className="font-headline text-xl">Add received stock</h3><select className={INPUT} required value={stock.product_id} onChange={(e) => setStock({ ...stock, product_id: e.target.value })}><option value="">Choose product</option>{rows.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.code}</option>)}</select><input className={INPUT} required type="number" min="1" step="1" value={stock.quantity} onChange={(e) => setStock({ ...stock, quantity: e.target.value })} aria-label="Quantity received" /><input className={INPUT} placeholder="Note (optional)" value={stock.note} onChange={(e) => setStock({ ...stock, note: e.target.value })} /><button className={BUTTON} disabled={busy || !branch}><PackagePlus className="h-4 w-4" />Add stock</button></form>
    </div>
    {user.role === 'Main Admin' && branches.length > 1 && <form onSubmit={moveStock} className={`${PANEL} grid gap-3 sm:grid-cols-2 xl:grid-cols-5`}><h3 className="font-headline text-xl sm:col-span-2 xl:col-span-5">Move stock between branches</h3><select className={INPUT} required value={transfer.product_id} onChange={(e) => setTransfer({ ...transfer, product_id: e.target.value })}><option value="">Choose product</option>{rows.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><select className={INPUT} value={transfer.from_branch} onChange={(e) => setTransfer({ ...transfer, from_branch: e.target.value })}>{branches.map((b) => <option key={b.code} value={b.code}>From: {b.name}</option>)}</select><select className={INPUT} required value={transfer.to_branch} onChange={(e) => setTransfer({ ...transfer, to_branch: e.target.value })}><option value="">To branch</option>{branches.filter((b) => b.code !== transfer.from_branch).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select><input className={INPUT} required type="number" min="1" value={transfer.quantity} onChange={(e) => setTransfer({ ...transfer, quantity: e.target.value })} aria-label="Transfer quantity" /><button className={BUTTON} disabled={busy}>Move stock</button></form>}
    <div className={PANEL}><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-headline text-xl">Available stock</h3><div className="flex gap-2"><input className={`${INPUT} w-56`} placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} /><button className="rounded-full border border-[#D2CEC2] px-4" onClick={() => void load()} aria-label="Refresh stock"><RefreshCw className="h-4 w-4" /></button></div></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[880px] text-left text-sm"><thead><tr className="border-b border-[#DFDCD2] text-[#59564E]"><th className="py-3">Product</th>{!branch && <th>Branch</th>}<th>Category</th><th>Price</th><th>Stock</th><th>Status</th>{canManage && <th>Change</th>}</tr></thead><tbody>{shown.map((p) => <tr className="border-b border-[#ECEAE0]" key={`${p.id}-${p.branch_code || 'none'}`}><td className="py-3 font-semibold">{p.image_url && <img src={p.image_url} alt="" className="mr-2 inline-block h-9 w-9 rounded-lg object-cover" />}{p.name}<span className="block text-xs font-normal text-[#59564E]">{p.code}</span></td>{!branch && <td>{branches.find((b) => b.code === p.branch_code)?.name || p.branch_code || 'Not stocked'}</td>}<td>{p.category}</td><td>{p.selling_price.toFixed(2)} / {p.unit}</td><td>{p.quantity} {p.unit}</td><td>{!p.active ? 'Inactive' : p.quantity === 0 ? 'Out of stock' : p.quantity <= p.low_stock_limit ? 'Low stock' : 'Good'}</td>{canManage && <td className="space-x-2 py-3"><button className="rounded-full border border-[#D2CEC2] px-3 py-1.5" onClick={() => { setEditingId(p.id); setNewProduct({ code: p.code, name: p.name, category: p.category, purchase_price: String(p.purchase_price), selling_price: String(p.selling_price), unit: p.unit, low_stock_limit: String(p.low_stock_limit), image_url: p.image_url }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button><button className="rounded-full border border-[#D2CEC2] px-3 py-1.5" onClick={() => void setProductActive(p, !p.active)}>{p.active ? 'Deactivate' : 'Activate'}</button></td>}</tr>)}{!shown.length && <tr><td colSpan={canManage ? 7 : 6} className="py-8 text-center text-[#59564E]">{busy ? 'Loading products…' : 'No products found yet.'}</td></tr>}</tbody></table></div><button onClick={() => void showMovements()} className="mt-4 rounded-full border border-[#D2CEC2] px-4 py-2 text-sm">{movements ? 'Refresh stock history' : 'View stock history'}</button>{movements && <div className="mt-3 max-h-72 overflow-auto divide-y divide-[#ECEAE0]">{movements.map((m) => <div key={m.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span>{m.created_at} · {m.product_name} · {m.branch_code} · {m.movement_type} · {m.user_name}</span><strong>{m.before_quantity} → {m.after_quantity} ({m.quantity > 0 ? '+' : ''}{m.quantity})</strong></div>)}{!movements.length && <p className="py-4 text-sm text-[#59564E]">No stock movements saved yet.</p>}</div>}</div>
  </section>;
}

export function DocumentsView({ branches, activeBranchCode, user, onToast }: Props) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [branch, setBranch] = useState(branchScope(user, activeBranchCode));
  const [search, setSearch] = useState(''); const [categoryFilter, setCategoryFilter] = useState('');
  const [fromDate, setFromDate] = useState(''); const [toDate, setToDate] = useState('');
  const [name, setName] = useState(''); const [category, setCategory] = useState('Purchase bill'); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState(''); const [file, setFile] = useState<File | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function load() {
    const params = new URLSearchParams(); if (branch) params.set('branch', branch); if (search) params.set('q', search); if (categoryFilter) params.set('category', categoryFilter); if (fromDate) params.set('from', fromDate); if (toDate) params.set('to', toDate);
    try { setItems(await apiRequest<Record<string, unknown>[]>(`/api/documents?${params}`)); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load documents.'); }
  }
  useEffect(() => { void load(); }, [branch, search, categoryFilter, fromDate, toDate]);
  useEffect(() => { if (user.role === 'Main Admin' && branch && !branches.some((item) => item.code === branch)) setBranch(branches[0]?.code || ''); }, [branches, branch, user.role]);
  async function uploadDocument(e: FormEvent) {
    e.preventDefault(); setError(''); if (!file) { setError('Choose a PDF, JPG or PNG file.'); return; }
    const form = new FormData(); form.set('file', file); form.set('name', name); form.set('category', category); form.set('document_date', date); form.set('description', description); form.set('branch_code', branch);
    setBusy(true);
    try { await apiRequest('/api/documents', { method: 'POST', body: form }); setName(''); setDescription(''); setFile(null); onToast('Document uploaded safely.'); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not upload the document.'); }
    finally { setBusy(false); }
  }
  async function openFile(id: string, download: boolean) {
    try { const response = await fetch(`/api/documents/${id}/${download ? 'download' : 'file'}`, { credentials: 'same-origin' }); if (!response.ok) throw new Error('Could not open this document.'); const blob = await response.blob(); const url = URL.createObjectURL(blob); if (download) { const a = document.createElement('a'); a.href = url; a.download = 'business-document'; a.click(); } else window.open(url, '_blank', 'noopener,noreferrer'); window.setTimeout(() => URL.revokeObjectURL(url), 60_000); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not open this document.'); }
  }
  return <section className="space-y-5"><div><h2 className="font-headline text-2xl">Business documents</h2><p className="mt-1 text-sm text-[#59564E]">Keep bills and receipts together. Only people with branch access can open them.</p></div><ErrorMessage text={error} />
    {user.role === 'Main Admin' && <label className="block max-w-sm text-sm">Branch<select className={`${INPUT} mt-1`} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>}
    {user.role === 'Main Admin' && !branch && <p className="rounded-xl bg-[#FFE1CC] px-4 py-3 text-sm">Choose one branch to upload a document.</p>}
    <form onSubmit={uploadDocument} className={`${PANEL} grid gap-3 sm:grid-cols-2 xl:grid-cols-3`}><h3 className="font-headline text-xl sm:col-span-2 xl:col-span-3">Upload a document</h3><input className={INPUT} required placeholder="Document name" value={name} onChange={(e) => setName(e.target.value)} /><select className={INPUT} value={category} onChange={(e) => setCategory(e.target.value)}>{['Purchase bill','Sales bill','Invoice','Payment receipt','Expense bill','Other'].map((v) => <option key={v}>{v}</option>)}</select><input className={INPUT} type="date" required value={date} onChange={(e) => setDate(e.target.value)} /><input className={INPUT} placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} /><input className={INPUT} type="file" required accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] || null)} /><button disabled={busy || !branch} className={BUTTON}><Upload className="h-4 w-4" /><Busy busy={busy} />Upload document</button></form>
    <div className={PANEL}><h3 className="font-headline text-xl">Saved documents</h3><div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><input className={INPUT} placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} /><select className={INPUT} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="">All categories</option>{['Purchase bill','Sales bill','Invoice','Payment receipt','Expense bill','Other'].map((v) => <option key={v}>{v}</option>)}</select><label className="text-xs text-[#59564E]">From<input className={`${INPUT} mt-1`} type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></label><label className="text-xs text-[#59564E]">To<input className={`${INPUT} mt-1`} type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} /></label>{user.role === 'Main Admin' && <select className={INPUT} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select>}</div><div className="mt-3 divide-y divide-[#ECEAE0]">{items.map((item) => <div key={String(item.id)} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex items-center gap-3"><FileText className="h-5 w-5" /><div><p className="font-semibold">{String(item.name)}</p><p className="text-xs text-[#59564E]">{String(item.category)} · {String(item.document_date)} · {String(item.branch_code)}</p></div></div><div className="flex gap-2"><button className="rounded-full border border-[#D2CEC2] px-4 py-2 text-sm" onClick={() => void openFile(String(item.id), false)}>Preview</button><button className="rounded-full border border-[#D2CEC2] p-3" aria-label="Download document" onClick={() => void openFile(String(item.id), true)}><Download className="h-4 w-4" /></button></div></div>)}{!items.length && <p className="py-6 text-sm text-[#59564E]">No documents found.</p>}</div></div>
  </section>;
}

export function DailyEntriesView({ branches, activeBranchCode, user, onToast }: Props) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]); const [branch, setBranch] = useState(branchScope(user, activeBranchCode));
  const [products, setProducts] = useState<ProductRow[]>([]); const [productId, setProductId] = useState(''); const [productQuantity, setProductQuantity] = useState('1');
  const [entryType, setEntryType] = useState('sale'); const [amount, setAmount] = useState(''); const [date, setDate] = useState(new Date().toISOString().slice(0, 10)); const [notes, setNotes] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function load() { try { const p = new URLSearchParams(); if (branch) p.set('branch', branch); setItems(await apiRequest<Record<string, unknown>[]>(`/api/entries?${p}`)); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load entries.'); } }
  useEffect(() => {
    void load();
    apiRequest<ProductRow[]>(`/api/products${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`).then(setProducts).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load products.'));
  }, [branch]);
  useEffect(() => { if (user.role === 'Main Admin' && branch && !branches.some((item) => item.code === branch)) setBranch(branches[0]?.code || ''); }, [branches, branch, user.role]);
  async function save(e: FormEvent) { e.preventDefault(); setError(''); setBusy(true); try { const needsProduct = entryType === 'sale' || entryType === 'purchase'; await apiRequest('/api/entries', { method: 'POST', body: jsonBody({ branch_code: branch, entry_date: date, entry_type: entryType, amount: Number(amount), notes, items: needsProduct ? [{ product_id: productId, quantity: Number(productQuantity) }] : [] }) }); setAmount(''); setNotes(''); setProductId(''); setProductQuantity('1'); onToast('Daily entry saved.'); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this entry.'); } finally { setBusy(false); } }
  async function editEntry(row: Record<string, unknown>) {
    const nextAmount = window.prompt('Enter the corrected amount:', String(row.amount));
    if (nextAmount === null || !Number.isFinite(Number(nextAmount)) || Number(nextAmount) < 0) return;
    const nextNotes = window.prompt('Update the note:', String(row.notes || ''));
    if (nextNotes === null) return;
    try {
      await apiRequest(`/api/entries/${String(row.id)}`, { method: 'PATCH', body: jsonBody({ entry_date: row.entry_date, entry_type: row.entry_type, amount: Number(nextAmount), payment_method: row.payment_method, notes: nextNotes }) });
      onToast('Entry updated. Its edit history was saved.'); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update this entry.'); }
  }
  async function showHistory(id: string) {
    try { const history = await apiRequest<Record<string, unknown>[]>(`/api/entries/${id}/history`); window.alert(history.length ? history.map((h) => `${String(h.edited_at)} · ${String(h.editor_name)}\nBefore: ${String(h.old_record)}\nAfter: ${String(h.new_record)}`).join('\n\n') : 'No edits have been made.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load edit history.'); }
  }
  const types = [['sale','Daily sales'],['purchase','Daily purchases'],['expense','Daily expenses'],['cash-received','Cash received'],['cash-paid','Cash paid'],['other-income','Other money received'],['other-payment','Other payment'],['closing-cash','Closing cash balance']];
  return <section className="space-y-5"><div><h2 className="font-headline text-2xl">Daily entries</h2><p className="mt-1 text-sm text-[#59564E]">Enter money for the day. Your branch, name and save time are recorded automatically.</p></div><ErrorMessage text={error} />
    {user.role === 'Main Admin' && <label className="block max-w-sm text-sm">Branch<select className={`${INPUT} mt-1`} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>}
    {user.role === 'Main Admin' && !branch && <p className="rounded-xl bg-[#FFE1CC] px-4 py-3 text-sm">Choose one branch above before saving an entry.</p>}
    <form onSubmit={save} className={`${PANEL} grid gap-3 sm:grid-cols-2 xl:grid-cols-4`}><label className="text-sm">Entry type<select className={`${INPUT} mt-1`} value={entryType} onChange={(e) => setEntryType(e.target.value)}>{types.map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label><label className="text-sm">Date<input className={`${INPUT} mt-1`} type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>{(entryType === 'sale' || entryType === 'purchase') && <><label className="text-sm">Product<select className={`${INPUT} mt-1`} required value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">Choose product</option>{products.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.quantity} available</option>)}</select></label><label className="text-sm">Quantity<input className={`${INPUT} mt-1`} type="number" min="1" step="1" required value={productQuantity} onChange={(e) => setProductQuantity(e.target.value)} /></label></>}<label className="text-sm">Amount<input className={`${INPUT} mt-1`} type="number" required min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label><label className="text-sm">Note<input className={`${INPUT} mt-1`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was this for?" /></label><div className="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-4"><button className={BUTTON} disabled={busy || !branch}><Busy busy={busy} />Save entry</button><span className="text-xs text-[#59564E]">Sales and purchases update product stock. Attach a bill in Business documents using the same date.</span></div></form>
    <div className={PANEL}><h3 className="font-headline text-xl">Recent entries</h3><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-[#DFDCD2] text-[#59564E]"><th className="py-3">Date</th><th>Type</th><th>Amount</th><th>Branch</th><th>Entered by</th><th>Notes</th><th>History</th></tr></thead><tbody>{items.map((r) => <tr key={String(r.id)} className="border-b border-[#ECEAE0]"><td className="py-3">{String(r.entry_date)}</td><td>{types.find(([v]) => v === r.entry_type)?.[1] || String(r.entry_type)}</td><td>{Number(r.amount).toFixed(2)}</td><td>{String(r.branch_code)}</td><td>{String(r.user_name)}</td><td>{String(r.notes || '')}</td><td className="space-x-2"><button className="underline" onClick={() => void showHistory(String(r.id))}>View</button>{user.role !== 'Worker' && <button className="underline" onClick={() => void editEntry(r)}>Edit</button>}</td></tr>)}{!items.length && <tr><td colSpan={7} className="py-6 text-[#59564E]">No daily entries saved yet.</td></tr>}</tbody></table></div></div>
  </section>;
}

export function BusinessReportsView({ branches, activeBranchCode, user, onToast }: Props) {
  const [branch, setBranch] = useState(branchScope(user, activeBranchCode)); const [from, setFrom] = useState(new Date().toISOString().slice(0, 10)); const [to, setTo] = useState(new Date().toISOString().slice(0, 10)); const [data, setData] = useState<{ entries: Record<string, unknown>[]; stock: Record<string, unknown>[] } | null>(null); const [activity, setActivity] = useState<Record<string, unknown>[]>([]); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function load() { setBusy(true); setError(''); try { const p = new URLSearchParams({ from, to }); if (branch) p.set('branch', branch); const activityParams = branch ? `?branch=${encodeURIComponent(branch)}` : ''; const [report, history] = await Promise.all([apiRequest<{ entries: Record<string, unknown>[]; stock: Record<string, unknown>[] }>(`/api/reports?${p}`), apiRequest<Record<string, unknown>[]>(`/api/activity${activityParams}`)]); setData(report); setActivity(history); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load this report.'); } finally { setBusy(false); } }
  useEffect(() => { void load(); }, [branch]);
  useEffect(() => { if (user.role === 'Main Admin' && branch && !branches.some((item) => item.code === branch)) setBranch(branches[0]?.code || ''); }, [branches, branch, user.role]);
  const csv = () => { if (!data) return; const rows = [['Type','Branch','Product','Count','Total / Quantity'], ...data.entries.map((r) => [String(r.entry_type), String(r.branch_code), '', String(r.count), String(r.total)]), ...data.stock.map((r) => ['stock', String(r.branch_code), String(r.product_name), '', String(r.quantity)])]; const text = rows.map((r) => r.map((v) => `"${v.replaceAll('"','""')}"`).join(',')).join('\n'); const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); link.download = `business-report-${from}-${to}.csv`; link.click(); URL.revokeObjectURL(link.href); onToast('CSV report downloaded.'); };
  return <section className="space-y-5"><div><h2 className="font-headline text-2xl">Reports</h2><p className="mt-1 text-sm text-[#59564E]">Reports use entries and stock saved in the database.</p></div><ErrorMessage text={error} /><div className={`${PANEL} flex flex-wrap items-end gap-3`}><label className="text-sm">From<input className={`${INPUT} mt-1`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="text-sm">To<input className={`${INPUT} mt-1`} type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>{user.role === 'Main Admin' && <label className="min-w-48 text-sm">Branch<select className={`${INPUT} mt-1`} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>}<button className={BUTTON} onClick={() => void load()} disabled={busy}><Busy busy={busy} />Show report</button><button className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D2CEC2] px-4 text-sm" onClick={csv} disabled={!data}><Download className="h-4 w-4" />Download CSV</button><button className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D2CEC2] px-4 text-sm" onClick={() => window.print()}><Printer className="h-4 w-4" />Print / save PDF</button></div>
    {data && <div className="grid gap-5 xl:grid-cols-2"><div className={PANEL}><h3 className="font-headline text-xl">Money entries · {from} to {to}</h3><div className="mt-3 divide-y divide-[#ECEAE0]">{data.entries.map((r, i) => <div key={`${r.branch_code}-${r.entry_type}-${i}`} className="flex justify-between gap-3 py-3"><span>{String(r.branch_code)} · {String(r.entry_type)} ({String(r.count)})</span><strong>{Number(r.total).toFixed(2)}</strong></div>)}{!data.entries.length && <p className="py-5 text-sm text-[#59564E]">No entries in this date range.</p>}</div></div><div className={PANEL}><h3 className="font-headline text-xl">Stock on hand</h3><div className="mt-3 divide-y divide-[#ECEAE0]">{data.stock.map((r, i) => <div key={`${r.product_id}-${i}`} className="flex justify-between gap-3 py-3"><span>{String(r.product_name)} · {String(r.branch_code)}</span><strong>{String(r.quantity)} {Number(r.quantity) <= Number(r.low_stock_limit) ? '· Low stock' : ''}</strong></div>)}{!data.stock.length && <p className="py-5 text-sm text-[#59564E]">No stock records yet.</p>}</div></div><div className={`${PANEL} xl:col-span-2`}><h3 className="font-headline text-xl">Activity History · recent actions</h3><div className="mt-3 divide-y divide-[#ECEAE0]">{activity.slice(0, 30).map((item) => <div key={String(item.id)} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span>{String(item.created_at)} · {String(item.user_name)} · {String(item.action)} · {String(item.details)}</span><span>{String(item.branch_code || 'All branches')}</span></div>)}{!activity.length && <p className="py-5 text-sm text-[#59564E]">No actions have been saved yet.</p>}</div></div></div>}
  </section>;
}
