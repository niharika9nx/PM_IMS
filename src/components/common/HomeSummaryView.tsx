import { useEffect, useState } from 'react';
import { ApiUser, apiRequest } from '../../utils/api';

const CARD = 'rounded-2xl border border-[#DFDCD2] bg-[#FAF9F5] p-5 sm:p-6';
type SummaryResponse = { entries: Array<{ branch_code: string; entry_type: string; count: number; total: number }>; stock: Array<{ quantity: number; low_stock_limit: number; branch_code: string; product_name: string }> };

export function HomeSummaryView({ user, branchCode, onNavigate }: { user: ApiUser; branchCode: string; onNavigate: (page: 'entries' | 'inventory' | 'documents') => void }) {
  const [summary, setSummary] = useState<SummaryResponse | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(true);
  const today = new Date().toISOString().slice(0, 10);
  useEffect(() => {
    const params = new URLSearchParams({ from: today, to: today });
    if (user.role !== 'Main Admin') params.set('branch', user.branchCode || branchCode);
    apiRequest<SummaryResponse>(`/api/reports?${params}`).then(setSummary).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load today’s totals.')).finally(() => setBusy(false));
  }, [user.branchCode, user.role, branchCode, today]);
  const totalFor = (type: string) => summary?.entries.filter((e) => e.entry_type === type).reduce((sum, e) => sum + Number(e.total), 0) || 0;
  const lowStock = summary?.stock.filter((p) => Number(p.quantity) <= Number(p.low_stock_limit)).length || 0;
  const cardData = [['Money earned', totalFor('sale') + totalFor('other-income')], ['Purchases', totalFor('purchase')], ['Expenses', totalFor('expense')], ['Cash received', totalFor('cash-received')], ['Cash paid', totalFor('cash-paid')], ['Products low on stock', lowStock]] as const;
  return <section className="space-y-5"><div><p className="text-sm text-[#59564E]">{today} · {user.role === 'Main Admin' ? 'All branches' : 'Your assigned branch'}</p><h2 className="mt-1 font-headline text-3xl">Hello, {user.name}</h2><p className="mt-1 text-sm text-[#59564E]">Here is what has been saved today. Totals update when an entry is saved.</p></div>
    {error && <p role="alert" className="rounded-xl bg-[#FFD8D4] px-4 py-3 text-sm text-[#630C0C]">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cardData.map(([label, value]) => <article key={label} className={CARD}><p className="text-sm text-[#59564E]">{label}</p><p className="mt-2 font-headline text-3xl">{typeof value === 'number' && label !== 'Products low on stock' ? `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : value}</p></article>)}</div>
    <div className={CARD}><h3 className="font-headline text-xl">What would you like to do?</h3><div className="mt-4 flex flex-wrap gap-3"><button className="rounded-full bg-[#111111] px-5 py-3 text-sm font-semibold text-[#F5EF00]" onClick={() => onNavigate('entries')}>Add daily entry</button><button className="rounded-full border border-[#D2CEC2] px-5 py-3 text-sm font-semibold" onClick={() => onNavigate('inventory')}>Open Products &amp; Stock</button><button className="rounded-full border border-[#D2CEC2] px-5 py-3 text-sm font-semibold" onClick={() => onNavigate('documents')}>Upload a bill</button></div>{busy && <p className="mt-3 text-sm">Loading today’s totals…</p>}</div>
  </section>;
}
