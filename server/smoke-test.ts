const base = process.env.API_BASE_URL || 'http://localhost:3011';
const adminEmail = process.env.IMS_TEST_ADMIN_EMAIL || 'admin@ims.test';
const adminPassword = process.env.IMS_TEST_ADMIN_PASSWORD || 'StrongTestPassword2026!';

async function call<T>(route: string, token?: string, body?: unknown, method = 'GET'): Promise<T> {
  const headers = new Headers();
  if (token) headers.set('Cookie', `ims_session=${token}`);
  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) requestBody = body;
  else if (body !== undefined) { headers.set('Content-Type', 'application/json'); requestBody = JSON.stringify(body); }
  const response = await fetch(`${base}${route}`, { method, headers, body: requestBody });
  const isJson = (response.headers.get('content-type') || '').includes('application/json');
  const result: unknown = isJson ? await response.json() : await response.text();
  if (!response.ok) throw new Error(`${method} ${route} returned ${response.status}: ${JSON.stringify(result)}`);
  return result as T;
}

async function main() {
  const loginResponse = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: adminEmail, password: adminPassword }) });
  if (!loginResponse.ok) throw new Error(`Admin login failed: ${loginResponse.status}`);
  const admin = loginResponse.headers.get('set-cookie')?.match(/ims_session=([^;]+)/)?.[1];
  if (!admin) throw new Error('Login did not set the HttpOnly session cookie.');
  const suffix = Date.now().toString().slice(-6);
  const sourceBranch = `QA-${suffix}`;
  const targetBranch = `QB-${suffix}`;
  await call('/api/branches', admin, { code: sourceBranch, name: 'Smoke Test North', address: '1 Test Street', manager_name: 'Smoke Manager', phone: '+1 555 111 2222' }, 'POST');
  await call('/api/branches', admin, { code: targetBranch, name: 'Smoke Test South', address: '2 Test Street', manager_name: 'Smoke Manager', phone: '+1 555 222 3333' }, 'POST');
  const managerEmail = `manager-${suffix}@ims.test`;
  await call('/api/users', admin, { name: 'Smoke Manager', email: managerEmail, password: 'ManagerPassword2026!', role: 'Branch Manager', branch_code: sourceBranch }, 'POST');
  const managerLogin = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: managerEmail, password: 'ManagerPassword2026!' }) });
  const manager = managerLogin.headers.get('set-cookie')?.match(/ims_session=([^;]+)/)?.[1];
  if (!manager) throw new Error('Branch manager login did not set a session cookie.');
  const workerEmail = `worker-${suffix}@ims.test`;
  await call('/api/users', manager, { name: 'Smoke Worker', email: workerEmail, password: 'WorkerPassword2026!', role: 'Worker', branch_code: sourceBranch }, 'POST');
  const workerLogin = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: workerEmail, password: 'WorkerPassword2026!' }) });
  const worker = workerLogin.headers.get('set-cookie')?.match(/ims_session=([^;]+)/)?.[1];
  if (!worker) throw new Error('Worker login did not set a session cookie.');
  const product = await call<{ id: string }>('/api/products', manager, { code: `TEST-${suffix}`, name: 'Smoke Test Product', category: 'Test', purchase_price: 3, selling_price: 6, unit: 'each', low_stock_limit: 7, branch_code: sourceBranch }, 'POST');
  await call('/api/stock/receive', manager, { product_id: product.id, quantity: 10, branch_code: sourceBranch }, 'POST');
  const sale = await call<{ id: string }>('/api/entries', manager, { branch_code: sourceBranch, entry_date: '2026-12-31', entry_type: 'sale', amount: 12, payment_method: 'Cash', items: [{ product_id: product.id, quantity: 2 }] }, 'POST');
  const products = await call<Array<{ quantity: number }>>(`/api/products?branch=${sourceBranch}`, manager);
  if (products[0]?.quantity !== 8) throw new Error(`A saved sale should reduce stock to 8; found ${products[0]?.quantity}.`);
  const outOfBranchProducts = await call<Array<{ branch_code: string }>>(`/api/products?branch=${targetBranch}`, manager);
  if (outOfBranchProducts.some((item) => item.branch_code !== sourceBranch)) throw new Error('Branch manager was able to read another branch.');
  await call('/api/stock/receive', worker, { product_id: product.id, quantity: 1, branch_code: sourceBranch }, 'POST');
  await call('/api/entries', manager, { branch_code: sourceBranch, entry_date: '2026-12-31', entry_type: 'purchase', amount: 9, items: [{ product_id: product.id, quantity: 3 }] }, 'POST');
  await call('/api/entries', worker, { branch_code: sourceBranch, entry_date: '2026-12-31', entry_type: 'purchase', amount: 3, items: [{ product_id: product.id, quantity: 1 }] }, 'POST');
  const workerUser = await call<{ user: { id: string } }>('/api/auth/me', worker);
  const workerEntries = await call<Array<{ id: string; branch_code: string; user_id: string; entry_type: string }>>(`/api/entries?branch=${targetBranch}`, worker);
  if (workerEntries.length !== 1 || workerEntries[0].branch_code !== sourceBranch || workerEntries[0].user_id !== workerUser.user.id || workerEntries[0].entry_type !== 'purchase') throw new Error('Worker entry list was not restricted to the assigned branch and own records.');
  let workerHistoryBlocked = false;
  try { await call(`/api/entries/${sale.id}/history`, worker); } catch (error) { workerHistoryBlocked = String(error).includes('403'); }
  if (!workerHistoryBlocked) throw new Error('Worker was able to view another user’s entry history.');
  await call(`/api/entries/${sale.id}`, manager, { entry_date: '2026-12-31', entry_type: 'sale', amount: 14, payment_method: 'Cash', notes: 'Corrected test sale' }, 'PATCH');
  const history = await call<unknown[]>(`/api/entries/${sale.id}/history`, manager);
  if (history.length !== 1) throw new Error('Entry edit history was not saved.');
  await call('/api/stock/transfer', admin, { product_id: product.id, from_branch: sourceBranch, to_branch: targetBranch, quantity: 2 }, 'POST');
  let negativeStockBlocked = false;
  try { await call('/api/entries', manager, { branch_code: sourceBranch, entry_date: '2026-12-31', entry_type: 'sale', amount: 500, items: [{ product_id: product.id, quantity: 99 }] }, 'POST'); } catch (error) { negativeStockBlocked = String(error).includes('Not enough stock'); }
  if (!negativeStockBlocked) throw new Error('A sale that exceeds stock was not blocked.');
  const form = new FormData();
  form.set('name', 'Smoke Test Bill'); form.set('category', 'Purchase bill'); form.set('document_date', '2026-12-31'); form.set('branch_code', sourceBranch);
  form.set('file', new Blob(['%PDF-1.4\nsmoke test'], { type: 'application/pdf' }), 'smoke.pdf');
  await call('/api/documents', manager, form, 'POST');
  const documents = await call<Array<{ id: string }>>(`/api/documents?branch=${sourceBranch}`, manager);
  if (documents.length !== 1) throw new Error('Uploaded document was not listed.');
  const fileResponse = await fetch(`${base}/api/documents/${documents[0].id}/file`, { headers: { Cookie: `ims_session=${manager}` } });
  if (!fileResponse.ok) throw new Error('Authenticated document preview failed.');
  const reports = await call<{ entries: Array<{ entry_type: string; total: number }> }>(`/api/reports?from=2026-12-31&to=2026-12-31&branch=${sourceBranch}`, manager);
  if (!reports.entries.some((entry) => entry.entry_type === 'sale' && entry.total === 14)) throw new Error('Report did not include the saved sale.');
  const movements = await call<unknown[]>(`/api/stock/movements?branch=${sourceBranch}`, manager);
  if (movements.length < 2) throw new Error('Stock receipt and sale history were not saved.');
  const settings = await call<Record<string, unknown>>('/api/settings', admin);
  const updatedSettings = { ...settings, companyName: 'Smoke Test Company' };
  await call('/api/settings', admin, updatedSettings, 'PATCH');
  const savedSettings = await call<Record<string, unknown>>('/api/settings', admin);
  if (savedSettings.companyName !== 'Smoke Test Company') throw new Error('Settings were not saved in the database.');
  await call(`/api/branches/${sourceBranch}/status`, admin, { status: 'Urgent', reason: 'Smoke test reason' }, 'PATCH');
  const scopedBranches = await call<Array<{ code: string; status: string; status_reason: string }>>('/api/branches', manager);
  if (scopedBranches.length !== 1 || scopedBranches[0].status !== 'Urgent' || scopedBranches[0].status_reason !== 'Smoke test reason') throw new Error('Branch status or branch scoping failed.');
  console.log('API smoke tests passed: login, role and branch permissions, worker purchase entry and history restrictions, products, received stock, sale deduction, transfer, negative-stock prevention, reports, private document upload/preview and stock history.');
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
