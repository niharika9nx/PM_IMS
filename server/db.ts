import { chmodSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.env.IMS_DATA_DIR || 'data');
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
chmodSync(dataDir, 0o700);
export const database = new DatabaseSync(path.join(dataDir, 'ims.sqlite'));
chmodSync(path.join(dataDir, 'ims.sqlite'), 0o600);
database.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS branches (
    code TEXT PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '',
    manager_name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Good' CHECK(status IN ('Good','Needs Attention','Urgent')),
    status_reason TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('Main Admin','Branch Manager','Worker')),
    branch_code TEXT REFERENCES branches(code), active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    category TEXT NOT NULL, image_url TEXT NOT NULL DEFAULT '', purchase_price REAL NOT NULL CHECK(purchase_price >= 0),
    selling_price REAL NOT NULL CHECK(selling_price >= 0), unit TEXT NOT NULL,
    low_stock_limit INTEGER NOT NULL DEFAULT 0 CHECK(low_stock_limit >= 0),
    active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS stock (
    product_id TEXT NOT NULL REFERENCES products(id), branch_code TEXT NOT NULL REFERENCES branches(code),
    quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0), updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY(product_id, branch_code)
  );
  CREATE TABLE IF NOT EXISTS stock_movements (
    id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id), branch_code TEXT NOT NULL REFERENCES branches(code),
    movement_type TEXT NOT NULL CHECK(movement_type IN ('opening','purchase','sale','transfer-in','transfer-out','adjustment')),
    quantity INTEGER NOT NULL, before_quantity INTEGER NOT NULL, after_quantity INTEGER NOT NULL,
    reference TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS entries (
    id TEXT PRIMARY KEY, branch_code TEXT NOT NULL REFERENCES branches(code), user_id TEXT NOT NULL REFERENCES users(id),
    entry_date TEXT NOT NULL, entry_type TEXT NOT NULL CHECK(entry_type IN ('sale','purchase','expense','cash-received','cash-paid','other-income','other-payment','closing-cash')),
    amount REAL NOT NULL CHECK(amount >= 0), payment_method TEXT NOT NULL DEFAULT 'Cash', notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS entry_edits (
    id TEXT PRIMARY KEY, entry_id TEXT NOT NULL REFERENCES entries(id), editor_id TEXT NOT NULL REFERENCES users(id),
    old_record TEXT NOT NULL, new_record TEXT NOT NULL, edited_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', category TEXT NOT NULL,
    branch_code TEXT NOT NULL REFERENCES branches(code), document_date TEXT NOT NULL, original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL UNIQUE, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL,
    uploaded_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS activity_history (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), branch_code TEXT,
    action TEXT NOT NULL, details TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS app_settings (
    setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_entries_branch_date ON entries(branch_code, entry_date);
  CREATE INDEX IF NOT EXISTS idx_documents_branch_date ON documents(branch_code, document_date);
  CREATE INDEX IF NOT EXISTS idx_stock_movements_product_branch ON stock_movements(product_id, branch_code, created_at);
`);
