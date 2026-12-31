import 'dotenv/config';
import { randomBytes, scryptSync, timingSafeEqual, createHmac, randomUUID } from 'node:crypto';
import { chmodSync, createReadStream, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { database } from './db';

type Role = 'Main Admin' | 'Branch Manager' | 'Worker';
type SessionUser = { id: string; name: string; email: string; role: Role; branchCode: string | null };
type AuthRequest = Request & { user?: SessionUser };
const app = express();
const port = Number(process.env.API_PORT || 3001);
let tokenSecret = process.env.IMS_SESSION_SECRET;
if (process.env.NODE_ENV === 'production' && (!tokenSecret || tokenSecret.length < 32)) {
  throw new Error('Set IMS_SESSION_SECRET to a random secret of at least 32 characters before starting the production server.');
}
if (!tokenSecret) {
  const secretPath = path.resolve(process.env.IMS_DATA_DIR || 'data', 'session.key');
  if (!existsSync(secretPath)) writeFileSync(secretPath, randomBytes(48), { mode: 0o600, flag: 'wx' });
  chmodSync(secretPath, 0o600);
  tokenSecret = readFileSync(secretPath, 'utf8');
}
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '1mb' }));

function tokenFor(user: SessionUser) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const signature = createHmac('sha256', tokenSecret!).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
function userFromToken(token: string): SessionUser | null {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = createHmac('sha256', tokenSecret!).update(payload).digest();
  let provided: Buffer;
  try { provided = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as SessionUser & { exp: number };
    if (data.exp < Date.now()) return null;
    return { id: data.id, name: data.name, email: data.email, role: data.role, branchCode: data.branchCode };
  } catch { return null; }
}
function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.header('authorization') || '';
  const cookie = req.header('cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith('ims_session='));
  const token = header.startsWith('Bearer ') ? header.slice(7) : cookie?.slice('ims_session='.length);
  const user = token ? userFromToken(token) : null;
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });
  const active = database.prepare('SELECT active FROM users WHERE id=?').get(user.id) as { active: number } | undefined;
  if (!active?.active) return res.status(401).json({ error: 'This account is not active.' });
  req.user = user;
  next();
}
function allow(...roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have permission to do this.' });
    next();
  };
}
function canUseBranch(user: SessionUser, code: string) {
  return user.role === 'Main Admin' || user.branchCode === code;
}
function branchFilter(req: AuthRequest): string | null {
  const requested = typeof req.query.branch === 'string' && req.query.branch.trim() ? req.query.branch.trim() : null;
  return req.user!.role === 'Main Admin' ? requested : req.user!.branchCode;
}
function requireBranch(req: AuthRequest, res: Response, code: string) {
  if (!canUseBranch(req.user!, code)) { res.status(403).json({ error: 'You can only open your assigned branch.' }); return false; }
  return true;
}
function logAction(user: SessionUser, action: string, details: string, branchCode: string | null = user.branchCode) {
  database.prepare('INSERT INTO activity_history(id,user_id,branch_code,action,details) VALUES(?,?,?,?,?)')
    .run(randomUUID(), user.id, branchCode, action, details);
}
function badInput(res: Response, message: string) { return res.status(400).json({ error: message }); }
function transaction<T>(work: () => T): T {
  database.exec('BEGIN IMMEDIATE');
  try { const result = work(); database.exec('COMMIT'); return result; }
  catch (error) { database.exec('ROLLBACK'); throw error; }
}
function stockRow(productId: string, branchCode: string) {
  return database.prepare('SELECT quantity FROM stock WHERE product_id=? AND branch_code=?').get(productId, branchCode) as { quantity: number } | undefined;
}
function updateBranchStockStatus(branchCode: string) {
  const counts = database.prepare(`SELECT SUM(CASE WHEN s.quantity=0 THEN 1 ELSE 0 END) out_count,
    SUM(CASE WHEN s.quantity>0 AND s.quantity<=p.low_stock_limit THEN 1 ELSE 0 END) low_count
    FROM stock s JOIN products p ON p.id=s.product_id WHERE s.branch_code=? AND p.active=1`).get(branchCode) as { out_count: number | null; low_count: number | null };
  const outCount = Number(counts.out_count || 0); const lowCount = Number(counts.low_count || 0);
  const status = outCount ? 'Urgent' : lowCount ? 'Needs Attention' : 'Good';
  const reason = outCount || lowCount ? [outCount ? `${outCount} product${outCount === 1 ? ' is' : 's are'} out of stock` : '', lowCount ? `${lowCount} product${lowCount === 1 ? ' is' : 's are'} low on stock` : ''].filter(Boolean).join('; ') + '.' : '';
  database.prepare('UPDATE branches SET status=?,status_reason=? WHERE code=?').run(status, reason, branchCode);
}

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') return badInput(res, 'Enter your email and password.');
  const record = database.prepare('SELECT id,name,email,password_hash,role,branch_code AS branchCode,active FROM users WHERE email=?').get(email.trim().toLowerCase()) as (SessionUser & { password_hash: string; active: number }) | undefined;
  if (!record?.active) return res.status(401).json({ error: 'Email or password is not correct.' });
  const [salt, saved] = record.password_hash.split(':');
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(saved, 'hex');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.status(401).json({ error: 'Email or password is not correct.' });
  const user: SessionUser = { id: record.id, name: record.name, email: record.email, role: record.role, branchCode: record.branchCode };
  logAction(user, 'Sign in', 'User signed in');
  res.setHeader('Set-Cookie', `ims_session=${tokenFor(user)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  res.json({ user });
});
app.post('/api/auth/logout', (_req, res) => {
  res.setHeader('Set-Cookie', `ims_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  res.json({ success: true });
});
app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => res.json({ user: req.user }));

app.use('/api', requireAuth);
app.get('/api/branches', (req: AuthRequest, res) => {
  const sql = `SELECT b.*,
    (SELECT COUNT(DISTINCT s.product_id) FROM stock s JOIN products p ON p.id=s.product_id WHERE s.branch_code=b.code AND p.active=1) product_count,
    (SELECT COALESCE(SUM(quantity),0) FROM stock WHERE branch_code=b.code) stock_units,
    (SELECT COUNT(*) FROM stock s JOIN products p ON p.id=s.product_id WHERE s.branch_code=b.code AND p.active=1 AND s.quantity<=p.low_stock_limit) low_stock_count,
    (SELECT COUNT(*) FROM users u WHERE u.branch_code=b.code AND u.active=1) worker_count,
    (SELECT COALESCE(SUM(amount),0) FROM entries WHERE branch_code=b.code AND entry_type='sale') sales_total,
    (SELECT COALESCE(SUM(amount),0) FROM entries WHERE branch_code=b.code AND entry_type='expense') expense_total,
    (SELECT COUNT(*) FROM documents WHERE branch_code=b.code) document_count
    FROM branches b WHERE b.active=1`;
  const rows = database.prepare(req.user!.role === 'Main Admin' ? `${sql} ORDER BY b.name` : `${sql} AND b.code=?`)
    .all(...(req.user!.role === 'Main Admin' ? [] : [req.user!.branchCode])) as unknown[];
  res.json(rows);
});
app.get('/api/settings', allow('Main Admin'), (_req, res) => {
  const defaults = { companyName: 'Business Management System', defaultCurrency: 'USD ($)', taxRatePercent: 0, globalLowStockThreshold: 5, autoReconcileTime: '06:00', emailAlertsEnabled: true, lowStockDigestEnabled: true };
  const rows = database.prepare('SELECT setting_key,setting_value FROM app_settings').all() as { setting_key: string; setting_value: string }[];
  const saved = Object.fromEntries(rows.map((row) => [row.setting_key, JSON.parse(row.setting_value)]));
  res.json({ ...defaults, ...saved });
});
app.patch('/api/settings', allow('Main Admin'), (req: AuthRequest, res) => {
  const values = req.body || {};
  const valid = typeof values.companyName === 'string' && values.companyName.trim().length > 0 &&
    ['USD ($)', 'EUR (€)', 'GBP (£)', 'CAD (C$)'].includes(values.defaultCurrency) &&
    Number.isFinite(values.taxRatePercent) && values.taxRatePercent >= 0 && values.taxRatePercent <= 100 &&
    Number.isInteger(values.globalLowStockThreshold) && values.globalLowStockThreshold >= 0 &&
    typeof values.autoReconcileTime === 'string' && /^\d{2}:\d{2}$/.test(values.autoReconcileTime) &&
    typeof values.emailAlertsEnabled === 'boolean' && typeof values.lowStockDigestEnabled === 'boolean';
  if (!valid) return badInput(res, 'Check the company name, currency, tax rate and stock threshold.');
  const save = database.prepare("INSERT INTO app_settings(setting_key,setting_value,updated_at) VALUES(?,?,datetime('now')) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=datetime('now')");
  transaction(() => { for (const [key, value] of Object.entries(values)) save.run(key, JSON.stringify(value)); });
  logAction(req.user!, 'Update settings', 'Organization settings changed', null);
  res.json({ success: true });
});
app.post('/api/branches', allow('Main Admin'), (req: AuthRequest, res) => {
  const { code, name, address = '', manager_name = '', phone = '' } = req.body || {};
  if (![code, name, manager_name].every((v) => typeof v === 'string' && v.trim()) || (phone && !/^[+()\d\s.-]{7,24}$/.test(phone))) return badInput(res, 'Enter a branch code, name, manager and valid phone number.');
  try { database.prepare('INSERT INTO branches(code,name,address,manager_name,phone) VALUES(?,?,?,?,?)').run(code.trim().toUpperCase(), name.trim(), address.trim(), manager_name.trim(), phone.trim()); }
  catch { return badInput(res, 'That branch code is already used.'); }
  logAction(req.user!, 'Add branch', name.trim(), code.trim().toUpperCase());
  res.status(201).json({ success: true });
});
app.patch('/api/branches/:code/status', allow('Main Admin'), (req: AuthRequest, res) => {
  const { status, reason } = req.body || {};
  if (!['Good', 'Needs Attention', 'Urgent'].includes(status) || typeof reason !== 'string' || (status !== 'Good' && reason.trim().length < 4)) return badInput(res, 'Add a short reason when a branch needs attention.');
  const result = database.prepare('UPDATE branches SET status=?,status_reason=? WHERE code=?').run(status, reason.trim(), req.params.code);
  if (!result.changes) return res.status(404).json({ error: 'Branch not found.' });
  logAction(req.user!, 'Change branch status', `${status}: ${reason.trim()}`, req.params.code);
  res.json({ success: true });
});

app.get('/api/products', (req: AuthRequest, res) => {
  const branch = branchFilter(req);
  if (branch && !requireBranch(req, res, branch)) return;
  const rows = database.prepare(`SELECT p.*, COALESCE(s.quantity,0) quantity, s.branch_code
    FROM products p LEFT JOIN stock s ON s.product_id=p.id ${branch ? 'WHERE s.branch_code=?' : ''} ORDER BY p.name`)
    .all(...(branch ? [branch] : []));
  res.json(rows);
});
app.post('/api/products', allow('Main Admin', 'Branch Manager'), (req: AuthRequest, res) => {
  const { code, name, category, purchase_price, selling_price, unit, low_stock_limit = 0, branch_code } = req.body || {};
  const branch = branch_code || req.user!.branchCode;
  if (!branch) return badInput(res, 'Choose a branch for this product.');
  if (!requireBranch(req, res, branch)) return;
  if (![code, name, category, unit].every((v) => typeof v === 'string' && v.trim()) || !Number.isFinite(purchase_price) || purchase_price < 0 || !Number.isFinite(selling_price) || selling_price < 0 || !Number.isInteger(low_stock_limit) || low_stock_limit < 0) return badInput(res, 'Check the product name, code, prices, unit and low-stock amount.');
  const id = randomUUID();
  try {
    transaction(() => {
      database.prepare('INSERT INTO products(id,code,name,category,purchase_price,selling_price,unit,low_stock_limit,image_url) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(id, code.trim().toUpperCase(), name.trim(), category.trim(), purchase_price, selling_price, unit.trim(), low_stock_limit, typeof req.body.image_url === 'string' ? req.body.image_url.slice(0, 500) : '');
      database.prepare('INSERT INTO stock(product_id,branch_code,quantity) VALUES(?,?,0)').run(id, branch);
      updateBranchStockStatus(branch);
    });
  } catch { return badInput(res, 'That product code is already used, or the details are not valid.'); }
  logAction(req.user!, 'Add product', `${name.trim()} (${code.trim().toUpperCase()})`, branch);
  res.status(201).json({ id });
});
app.patch('/api/products/:id', allow('Main Admin', 'Branch Manager'), (req: AuthRequest, res) => {
  const { code, name, category, purchase_price, selling_price, unit, low_stock_limit, active, image_url } = req.body || {};
  if (![code, name, category, unit].every((v) => typeof v === 'string' && v.trim()) || !Number.isFinite(purchase_price) || purchase_price < 0 || !Number.isFinite(selling_price) || selling_price < 0 || !Number.isInteger(low_stock_limit) || low_stock_limit < 0 || typeof active !== 'boolean') return badInput(res, 'Check the product details before saving.');
  try {
    const result = database.prepare(`UPDATE products SET code=?,name=?,category=?,purchase_price=?,selling_price=?,unit=?,low_stock_limit=?,active=?,image_url=?,updated_at=datetime('now') WHERE id=?`)
      .run(code.trim().toUpperCase(), name.trim(), category.trim(), purchase_price, selling_price, unit.trim(), low_stock_limit, active ? 1 : 0, typeof image_url === 'string' ? image_url.slice(0, 500) : '', req.params.id);
    if (!result.changes) return res.status(404).json({ error: 'Product not found.' });
  } catch { return badInput(res, 'That product code is already used.'); }
  logAction(req.user!, 'Edit product', name.trim());
  for (const branch of database.prepare('SELECT DISTINCT branch_code FROM stock WHERE product_id=?').all(req.params.id) as { branch_code: string }[]) updateBranchStockStatus(branch.branch_code);
  res.json({ success: true });
});
app.get('/api/stock/movements', (req: AuthRequest, res) => {
  const branch = branchFilter(req);
  if (branch && !requireBranch(req, res, branch)) return;
  const rows = database.prepare(`SELECT m.*,p.name product_name,p.code product_code,u.name user_name FROM stock_movements m JOIN products p ON p.id=m.product_id JOIN users u ON u.id=m.user_id ${branch ? 'WHERE m.branch_code=?' : ''} ORDER BY m.created_at DESC LIMIT 500`)
    .all(...(branch ? [branch] : []));
  res.json(rows);
});
app.post('/api/stock/receive', allow('Main Admin', 'Branch Manager', 'Worker'), (req: AuthRequest, res) => {
  const { product_id, quantity, branch_code, note = '' } = req.body || {};
  const branch = branch_code || req.user!.branchCode;
  if (!branch) return badInput(res, 'Choose a branch before adding stock.');
  if (!requireBranch(req, res, branch)) return;
  if (typeof product_id !== 'string' || !Number.isInteger(quantity) || quantity <= 0) return badInput(res, 'Enter a product and a quantity greater than zero.');
  try {
    transaction(() => {
      const product = database.prepare('SELECT active FROM products WHERE id=?').get(product_id) as { active: number } | undefined;
      if (!product?.active) throw new Error('This product is not active.');
      const before = stockRow(product_id, branch)?.quantity ?? 0;
      database.prepare('INSERT INTO stock(product_id,branch_code,quantity) VALUES(?,?,?) ON CONFLICT(product_id,branch_code) DO UPDATE SET quantity=quantity+excluded.quantity,updated_at=datetime(\'now\')').run(product_id, branch, quantity);
      database.prepare('INSERT INTO stock_movements(id,product_id,branch_code,movement_type,quantity,before_quantity,after_quantity,note,user_id) VALUES(?,?,?,?,?,?,?,?,?)').run(randomUUID(), product_id, branch, 'purchase', quantity, before, before + quantity, String(note).slice(0, 500), req.user!.id);
      updateBranchStockStatus(branch);
    });
  } catch { return badInput(res, 'Could not add stock. Check the product and branch.'); }
  logAction(req.user!, 'Receive stock', `${quantity} units received`, branch);
  res.status(201).json({ success: true });
});
app.post('/api/stock/transfer', allow('Main Admin', 'Branch Manager'), (req: AuthRequest, res) => {
  const { product_id, from_branch, to_branch, quantity, note = '' } = req.body || {};
  if (typeof product_id !== 'string' || typeof from_branch !== 'string' || typeof to_branch !== 'string' || from_branch === to_branch || !Number.isInteger(quantity) || quantity <= 0) return badInput(res, 'Choose two different branches and enter a quantity greater than zero.');
  if (!requireBranch(req, res, from_branch) || !requireBranch(req, res, to_branch)) return;
  try {
    transaction(() => {
      const source = stockRow(product_id, from_branch)?.quantity ?? 0;
      const product = database.prepare('SELECT active FROM products WHERE id=?').get(product_id) as { active: number } | undefined;
      if (!product?.active) throw new Error('This product is not active.');
      if (source < quantity) throw new Error('Not enough stock for this transfer.');
      const destination = stockRow(product_id, to_branch)?.quantity ?? 0;
      database.prepare('UPDATE stock SET quantity=quantity-?,updated_at=datetime(\'now\') WHERE product_id=? AND branch_code=?').run(quantity, product_id, from_branch);
      database.prepare('INSERT INTO stock(product_id,branch_code,quantity) VALUES(?,?,?) ON CONFLICT(product_id,branch_code) DO UPDATE SET quantity=quantity+excluded.quantity,updated_at=datetime(\'now\')').run(product_id, to_branch, quantity);
      const add = database.prepare('INSERT INTO stock_movements(id,product_id,branch_code,movement_type,quantity,before_quantity,after_quantity,reference,note,user_id) VALUES(?,?,?,?,?,?,?,?,?,?)');
      const reference = `transfer-${randomUUID()}`;
      add.run(randomUUID(), product_id, from_branch, 'transfer-out', -quantity, source, source - quantity, reference, String(note).slice(0, 500), req.user!.id);
      add.run(randomUUID(), product_id, to_branch, 'transfer-in', quantity, destination, destination + quantity, reference, String(note).slice(0, 500), req.user!.id);
      updateBranchStockStatus(from_branch);
      updateBranchStockStatus(to_branch);
    });
  } catch (error) { return badInput(res, error instanceof Error ? error.message : 'Could not complete the stock transfer.'); }
  logAction(req.user!, 'Transfer stock', `${quantity} units transferred`, from_branch);
  res.status(201).json({ success: true });
});

app.get('/api/entries', (req: AuthRequest, res) => {
  const branch = branchFilter(req);
  if (branch && !requireBranch(req, res, branch)) return;
  const from = typeof req.query.from === 'string' ? req.query.from : '0000-01-01';
  const to = typeof req.query.to === 'string' ? req.query.to : '9999-12-31';
  const type = typeof req.query.type === 'string' && req.query.type ? req.query.type : '';
  if (type && !['sale', 'purchase', 'expense', 'cash-received', 'cash-paid', 'other-income', 'other-payment', 'closing-cash'].includes(type)) return badInput(res, 'Choose a valid entry type.');
  const ownEntries = req.user!.role === 'Worker';
  const rows = database.prepare(`SELECT e.*,u.name user_name FROM entries e JOIN users u ON u.id=e.user_id WHERE e.entry_date BETWEEN ? AND ? ${branch ? 'AND e.branch_code=?' : ''} ${ownEntries ? 'AND e.user_id=?' : ''} ${type ? 'AND e.entry_type=?' : ''} ORDER BY e.entry_date DESC,e.created_at DESC`)
    .all(...[from, to, ...(branch ? [branch] : []), ...(ownEntries ? [req.user!.id] : []), ...(type ? [type] : [])]);
  res.json(rows);
});
app.post('/api/entries', allow('Main Admin', 'Branch Manager', 'Worker'), (req: AuthRequest, res) => {
  const { branch_code, entry_date, entry_type, amount, payment_method = 'Cash', notes = '', items = [] } = req.body || {};
  const branch = branch_code || req.user!.branchCode;
  if (!branch) return badInput(res, 'Choose a branch for this entry.');
  if (!requireBranch(req, res, branch)) return;
  if (typeof entry_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry_date) || !['sale', 'purchase', 'expense', 'cash-received', 'cash-paid', 'other-income', 'other-payment', 'closing-cash'].includes(entry_type) || !Number.isFinite(amount) || amount < 0 || !Array.isArray(items)) return badInput(res, 'Check the date, entry type and amount.');
  if (['sale', 'purchase'].includes(entry_type) && items.length === 0) return badInput(res, 'Choose the product and quantity for this sale or purchase.');
  if (['sale', 'purchase'].includes(entry_type) && items.some((item: unknown) => {
    if (!item || typeof item !== 'object') return true;
    const product = item as { product_id?: unknown; quantity?: unknown };
    return typeof product.product_id !== 'string' || typeof product.quantity !== 'number' || !Number.isInteger(product.quantity) || product.quantity <= 0;
  })) return badInput(res, 'Check each product and quantity on this sale.');
  const id = randomUUID();
  try {
    transaction(() => {
      if (['sale', 'purchase'].includes(entry_type)) {
        for (const item of items as { product_id: string; quantity: number }[]) {
          const before = stockRow(item.product_id, branch)?.quantity ?? 0;
          const isSale = entry_type === 'sale';
          const product = database.prepare('SELECT active FROM products WHERE id=?').get(item.product_id) as { active: number } | undefined;
          if (!product?.active) throw new Error('One of the products is not active.');
          if (isSale && before < item.quantity) throw new Error('Not enough stock for one of the products. No sale was saved.');
          const after = isSale ? before - item.quantity : before + item.quantity;
          database.prepare('INSERT INTO stock(product_id,branch_code,quantity) VALUES(?,?,?) ON CONFLICT(product_id,branch_code) DO UPDATE SET quantity=excluded.quantity,updated_at=datetime(\'now\')').run(item.product_id, branch, after);
          database.prepare('INSERT INTO stock_movements(id,product_id,branch_code,movement_type,quantity,before_quantity,after_quantity,reference,user_id) VALUES(?,?,?,?,?,?,?,?,?)').run(randomUUID(), item.product_id, branch, isSale ? 'sale' : 'purchase', isSale ? -item.quantity : item.quantity, before, after, id, req.user!.id);
        }
        updateBranchStockStatus(branch);
      }
      database.prepare('INSERT INTO entries(id,branch_code,user_id,entry_date,entry_type,amount,payment_method,notes) VALUES(?,?,?,?,?,?,?,?)').run(id, branch, req.user!.id, entry_date, entry_type, amount, String(payment_method).slice(0, 40), String(notes).slice(0, 2000));
    });
  } catch (error) { return badInput(res, error instanceof Error ? error.message : 'Could not save the entry.'); }
  logAction(req.user!, 'Add daily entry', `${entry_type}: ${amount}`, branch);
  res.status(201).json({ id });
});
app.patch('/api/entries/:id', requireAuth, (req: AuthRequest, res) => {
  const entry = database.prepare('SELECT * FROM entries WHERE id=?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!entry) return res.status(404).json({ error: 'Entry not found.' });
  const canEdit = req.user!.role === 'Main Admin' || (req.user!.branchCode === entry.branch_code && req.user!.role === 'Branch Manager');
  if (!canEdit) return res.status(403).json({ error: 'Only a branch manager or main admin can edit this entry.' });
  const { entry_date, entry_type, amount, payment_method, notes } = req.body || {};
  if (entry_type !== entry.entry_type) return badInput(res, 'The entry type cannot be changed after saving. Add a corrected entry instead.');
  if (typeof entry_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry_date) || !Number.isFinite(amount) || amount < 0 || typeof notes !== 'string' || typeof payment_method !== 'string' || payment_method.length > 40) return badInput(res, 'Check the date, amount and notes.');
  transaction(() => {
    database.prepare('INSERT INTO entry_edits(id,entry_id,editor_id,old_record,new_record) VALUES(?,?,?,?,?)').run(randomUUID(), req.params.id, req.user!.id, JSON.stringify(entry), JSON.stringify({ entry_date, entry_type, amount, payment_method, notes }));
    database.prepare(`UPDATE entries SET entry_date=?,entry_type=?,amount=?,payment_method=?,notes=?,updated_at=datetime('now') WHERE id=?`).run(entry_date, entry_type, amount, payment_method, notes.slice(0, 2000), req.params.id);
  });
  logAction(req.user!, 'Edit daily entry', req.params.id, String(entry.branch_code));
  res.json({ success: true });
});
app.get('/api/entries/:id/history', (req: AuthRequest, res) => {
  const entry = database.prepare('SELECT branch_code,user_id FROM entries WHERE id=?').get(req.params.id) as { branch_code: string; user_id: string } | undefined;
  if (!entry) return res.status(404).json({ error: 'Entry not found.' });
  if (req.user!.role === 'Worker' && entry.user_id !== req.user!.id) return res.status(403).json({ error: 'You can only view your own entry history.' });
  if (!requireBranch(req, res, entry.branch_code)) return;
  res.json(database.prepare('SELECT h.*,u.name editor_name FROM entry_edits h JOIN users u ON u.id=h.editor_id WHERE entry_id=? ORDER BY edited_at DESC').all(req.params.id));
});

const uploadRoot = path.resolve(process.env.IMS_UPLOAD_DIR || 'private-uploads');
mkdirSync(uploadRoot, { recursive: true, mode: 0o700 });
chmodSync(uploadRoot, 0o700);
const allowedMime = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const upload = multer({
  storage: multer.diskStorage({ destination: uploadRoot, filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`) }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, allowedMime.has(file.mimetype) && /\.(pdf|jpe?g|png)$/i.test(file.originalname)),
});
app.get('/api/documents', (req: AuthRequest, res) => {
  const branch = branchFilter(req);
  if (branch && !requireBranch(req, res, branch)) return;
  const q = typeof req.query.q === 'string' ? `%${req.query.q.slice(0, 100)}%` : '%';
  const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : '%';
  const from = typeof req.query.from === 'string' ? req.query.from : '0000-01-01';
  const to = typeof req.query.to === 'string' ? req.query.to : '9999-12-31';
  const rows = database.prepare(`SELECT d.id,d.name,d.description,d.category,d.branch_code,d.document_date,d.original_name,d.mime_type,d.size_bytes,d.uploaded_by,d.created_at,u.name uploader_name FROM documents d JOIN users u ON u.id=d.uploaded_by WHERE (d.name LIKE ? OR d.description LIKE ?) AND d.category LIKE ? AND d.document_date BETWEEN ? AND ? ${branch ? 'AND d.branch_code=?' : ''} ORDER BY d.document_date DESC,d.created_at DESC`)
    .all(...(branch ? [q, q, category, from, to, branch] : [q, q, category, from, to]));
  res.json(rows);
});
app.post('/api/documents', upload.single('file'), (req: AuthRequest, res) => {
  const file = req.file;
  const { name, description = '', category, branch_code, document_date } = req.body || {};
  const branch = branch_code || req.user!.branchCode;
  if (!file) return badInput(res, 'Choose a PDF, JPG or PNG file under 10 MB.');
  const bytes = readFileSync(file.path);
  const signatureValid = file.mimetype === 'application/pdf'
    ? bytes.subarray(0, 5).toString() === '%PDF-'
    : file.mimetype === 'image/jpeg'
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : file.mimetype === 'image/png'
        ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        : false;
  if (!signatureValid) { unlinkSync(file.path); return badInput(res, 'This file is not a valid PDF, JPG or PNG.'); }
  if (!branch) { unlinkSync(file.path); return badInput(res, 'Choose a branch for this document.'); }
  if (!requireBranch(req, res, branch)) { unlinkSync(file.path); return; }
  if (typeof name !== 'string' || !name.trim() || typeof category !== 'string' || !category.trim() || typeof document_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(document_date)) { unlinkSync(file.path); return badInput(res, 'Enter a document name, category and date.'); }
  const id = randomUUID();
  database.prepare('INSERT INTO documents(id,name,description,category,branch_code,document_date,original_name,stored_name,mime_type,size_bytes,uploaded_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .run(id, name.trim().slice(0, 160), String(description).slice(0, 2000), category.trim().slice(0, 80), branch, document_date, path.basename(file.originalname).slice(0, 180), path.basename(file.filename), file.mimetype, file.size, req.user!.id);
  logAction(req.user!, 'Upload document', name.trim(), branch);
  res.status(201).json({ id });
});
app.get('/api/documents/:id/file', (req: AuthRequest, res) => {
  const doc = database.prepare('SELECT * FROM documents WHERE id=?').get(req.params.id) as { branch_code: string; stored_name: string; mime_type: string; original_name: string } | undefined;
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (!requireBranch(req, res, doc.branch_code)) return;
  res.type(doc.mime_type).setHeader('Content-Disposition', `inline; filename="${doc.original_name.replace(/["\\\r\n]/g, '_')}"`);
  createReadStream(path.join(uploadRoot, doc.stored_name)).on('error', () => res.status(404).end()).pipe(res);
});
app.get('/api/documents/:id/download', (req: AuthRequest, res) => {
  const doc = database.prepare('SELECT * FROM documents WHERE id=?').get(req.params.id) as { branch_code: string; stored_name: string; original_name: string } | undefined;
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (!requireBranch(req, res, doc.branch_code)) return;
  res.download(path.join(uploadRoot, doc.stored_name), doc.original_name.replace(/["\\\r\n]/g, '_'));
});

app.get('/api/reports', allow('Main Admin', 'Branch Manager', 'Worker'), (req: AuthRequest, res) => {
  const from = typeof req.query.from === 'string' ? req.query.from : new Date().toISOString().slice(0, 10);
  const to = typeof req.query.to === 'string' ? req.query.to : from;
  const requested = branchFilter(req);
  if (requested && !requireBranch(req, res, requested)) return;
  const params: (string | number)[] = [from, to];
  const clause = requested ? ' AND branch_code=?' : '';
  if (requested) params.push(requested);
  const ownEntriesClause = req.user!.role === 'Worker' ? ' AND user_id=?' : '';
  if (req.user!.role === 'Worker') params.push(req.user!.id);
  const entries = database.prepare(`SELECT branch_code,entry_type,COUNT(*) count,SUM(amount) total FROM entries WHERE entry_date BETWEEN ? AND ?${clause}${ownEntriesClause} GROUP BY branch_code,entry_type ORDER BY branch_code,entry_type`).all(...params);
  const stock = database.prepare(`SELECT p.id product_id,p.code product_code,p.name product_name,p.category,s.branch_code,s.quantity,p.low_stock_limit,p.purchase_price,p.selling_price FROM stock s JOIN products p ON p.id=s.product_id ${requested ? 'WHERE s.branch_code=?' : ''} ORDER BY p.name`)
    .all(...(requested ? [requested] : []));
  res.json({ from, to, entries, stock });
});
app.get('/api/activity', allow('Main Admin', 'Branch Manager', 'Worker'), (req: AuthRequest, res) => {
  const branch = branchFilter(req);
  if (branch && !requireBranch(req, res, branch)) return;
  const ownActions = req.user!.role === 'Worker';
  const where = [branch ? 'a.branch_code=?' : '', ownActions ? 'a.user_id=?' : ''].filter(Boolean).join(' AND ');
  res.json(database.prepare(`SELECT a.*,u.name user_name FROM activity_history a JOIN users u ON u.id=a.user_id ${where ? `WHERE ${where}` : ''} ORDER BY a.created_at DESC LIMIT 500`).all(...[...(branch ? [branch] : []), ...(ownActions ? [req.user!.id] : [])]));
});
app.get('/api/users', allow('Main Admin', 'Branch Manager'), (req: AuthRequest, res) => {
  const branch = branchFilter(req);
  if (branch && !requireBranch(req, res, branch)) return;
  res.json(database.prepare(`SELECT id,name,email,role,branch_code,active,created_at FROM users ${branch ? 'WHERE branch_code=?' : ''} ORDER BY name`).all(...(branch ? [branch] : [])));
});
app.post('/api/users', allow('Main Admin', 'Branch Manager'), (req: AuthRequest, res) => {
  const { name, email, password, role, branch_code } = req.body || {};
  const branch = branch_code || req.user!.branchCode;
  const roles: Role[] = ['Main Admin', 'Branch Manager', 'Worker'];
  if (req.user!.role === 'Branch Manager' && role !== 'Worker') return res.status(403).json({ error: 'Branch managers can add workers only.' });
  if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email || '') || typeof password !== 'string' || password.length < 12 || !roles.includes(role) || (role !== 'Main Admin' && !branch)) return badInput(res, 'Use a name, valid email, password with 12 or more characters, role and branch.');
  if (branch && !requireBranch(req, res, branch)) return;
  const salt = randomBytes(16).toString('hex');
  const hash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  try { database.prepare('INSERT INTO users(id,name,email,password_hash,role,branch_code) VALUES(?,?,?,?,?,?)').run(randomUUID(), name.trim(), email.trim().toLowerCase(), hash, role, role === 'Main Admin' ? null : branch); }
  catch { return badInput(res, 'That email address is already in use.'); }
  logAction(req.user!, 'Add user', `${name.trim()} · ${role}`, branch || null);
  res.status(201).json({ success: true });
});
app.patch('/api/users/:id/active', allow('Main Admin', 'Branch Manager'), (req: AuthRequest, res) => {
  const target = database.prepare('SELECT id,role,branch_code FROM users WHERE id=?').get(req.params.id) as { id: string; role: Role; branch_code: string | null } | undefined;
  if (!target) return res.status(404).json({ error: 'Account not found.' });
  if (target.id === req.user!.id) return badInput(res, 'You cannot deactivate your own account.');
  if (req.user!.role === 'Branch Manager' && (target.branch_code !== req.user!.branchCode || target.role !== 'Worker')) return res.status(403).json({ error: 'You can only manage workers in your branch.' });
  if (typeof req.body?.active !== 'boolean') return badInput(res, 'Choose whether this account should be active.');
  database.prepare('UPDATE users SET active=? WHERE id=?').run(req.body.active ? 1 : 0, target.id);
  logAction(req.user!, req.body.active ? 'Activate account' : 'Deactivate account', target.id, target.branch_code);
  res.json({ success: true });
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'This business action was not found.' }));
if (process.env.NODE_ENV === 'production') {
  const buildDir = path.resolve('dist');
  app.use(express.static(buildDir, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => res.sendFile(path.join(buildDir, 'index.html')));
}
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof multer.MulterError) return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'File is too large. The limit is 10 MB.' : 'Choose one supported document file.' });
  console.error(error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
app.listen(port, () => console.log(`IMS API listening on http://localhost:${port}`));
