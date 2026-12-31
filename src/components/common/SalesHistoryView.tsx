import { useEffect, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Branch } from '../../types/ims';
import { ApiUser, apiRequest } from '../../utils/api';

const BOX = 'rounded-2xl border border-[#DFDCD2] bg-[#FAF9F5] p-5 sm:p-6';
const FIELD = 'w-full rounded-xl border border-[#D2CEC2] bg-white px-3.5 py-3 text-sm';
type SaleRow = { id: string; entry_date: string; branch_code: string; amount: number; payment_method: string; notes: string; user_name: string; created_at: string };
export function SalesHistoryView({ branches, activeBranchCode, user, onRecordSale }: { branches: Array<Pick<Branch, 'code' | 'name'>>; activeBranchCode: string; user: ApiUser; onRecordSale: () => void }) {
  const [rows, setRows] = useState<SaleRow[]>([]); const [branch, setBranch] = useState(user.role === 'Main Admin' ? '' : user.branchCode || activeBranchCode);
  const [from, setFrom] = useState(new Date().toISOString().slice(0, 10)); const [to, setTo] = useState(new Date().toISOString().slice(0, 10)); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function load() { setBusy(true); setError(''); try { const params = new URLSearchParams({ from, to, type: 'sale' }); if (branch) params.set('branch', branch); setRows(await apiRequest<SaleRow[]>(`/api/entries?${params}`)); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load sales.'); } finally { setBusy(false); } }
  useEffect(() => { void load(); }, [branch, from, to]);
  useEffect(() => { if (user.role === 'Main Admin' && branch && !branches.some((item) => item.code === branch)) setBranch(branches[0]?.code || ''); }, [branches, branch, user.role]);
  const total = rows.reduce((sum, row) => sum + Number(row.amount), 0);
  return <section className="space-y-5"><header className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-headline text-2xl">Sales List</h2><p className="mt-1 text-sm text-[#59564E]">Saved sales from the selected dates and branch.</p></div><button onClick={onRecordSale} className="min-h-11 rounded-full bg-[#111111] px-5 py-2.5 text-sm font-semibold text-[#F5EF00]">Record a sale</button></header>
    {error && <p role="alert" className="rounded-xl bg-[#FFD8D4] px-4 py-3 text-sm text-[#630C0C]">{error}</p>}
    <div className={`${BOX} grid gap-3 sm:grid-cols-2 xl:grid-cols-4`}><label className="text-sm">From<input className={`${FIELD} mt-1`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="text-sm">To<input className={`${FIELD} mt-1`} type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>{user.role === 'Main Admin' && <label className="text-sm">Branch<select className={`${FIELD} mt-1`} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>}<div className="flex items-end justify-between"><p className="text-sm text-[#59564E]">Total money earned</p><strong className="font-headline text-2xl">${total.toFixed(2)}</strong></div></div>
    <div className={BOX}><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b border-[#DFDCD2] text-[#59564E]"><th className="py-3">Date</th><th>Branch</th><th>Amount</th><th>Paid by</th><th>Worker</th><th>Note</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-b border-[#ECEAE0]"><td className="py-3">{r.entry_date}</td><td>{r.branch_code}</td><td>${Number(r.amount).toFixed(2)}</td><td>{r.payment_method}</td><td>{r.user_name}</td><td>{r.notes}</td></tr>)}{!rows.length && <tr><td colSpan={6} className="py-7 text-center text-[#59564E]">{busy ? <LoaderCircle className="mx-auto h-5 w-5 animate-spin" /> : 'No sales in this date range.'}</td></tr>}</tbody></table></div></div>
  </section>;
}
