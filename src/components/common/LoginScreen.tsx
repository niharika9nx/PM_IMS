import { FormEvent, useState } from 'react';
import { Building2, LoaderCircle } from 'lucide-react';
import { ApiUser, apiRequest } from '../../utils/api';

export function LoginScreen({ onLogin }: { onLogin: (user: ApiUser) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest<{ user: ApiUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      onLogin(result.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F2F0E7] flex items-center justify-center p-5">
      <form onSubmit={submit} className="w-full max-w-md rounded-[28px] bg-[#FAF9F5] border border-[#DFDCD2] p-7 sm:p-9 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-[#F5EF00] flex items-center justify-center mb-6"><Building2 /></div>
        <p className="text-xs uppercase tracking-[0.16em] text-[#59564E]">Business Management</p>
        <h1 className="font-headline text-3xl mt-2">Welcome back</h1>
        <p className="text-[#59564E] mt-2 mb-7">Sign in with your work account to continue.</p>
        <label className="block text-sm font-semibold mb-2" htmlFor="login-email">Email address</label>
        <input id="login-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#D2CEC2] bg-white px-4 py-3 mb-5" />
        <label className="block text-sm font-semibold mb-2" htmlFor="login-password">Password</label>
        <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#D2CEC2] bg-white px-4 py-3" />
        {error && <p role="alert" className="mt-4 rounded-xl bg-[#FFD8D4] px-4 py-3 text-sm text-[#630C0C]">{error}</p>}
        <button disabled={busy} className="mt-7 w-full min-h-12 rounded-full bg-[#111111] text-[#F5EF00] font-semibold disabled:opacity-60 inline-flex items-center justify-center gap-2">
          {busy && <LoaderCircle className="w-4 h-4 animate-spin" />}{busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
