export interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: 'Main Admin' | 'Branch Manager' | 'Worker';
  branchCode: string | null;
}

export async function signOut() {
  try { await apiRequest('/api/auth/logout', { method: 'POST' }); }
  finally { localStorage.removeItem('ims_session_token'); }
}

export async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(url, { ...init, credentials: 'same-origin', headers });
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) throw new Error(body?.error || 'Could not complete that action. Please try again.');
  return body as T;
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}
