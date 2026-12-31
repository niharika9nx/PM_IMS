import 'dotenv/config';
import { randomBytes, scryptSync, randomUUID } from 'node:crypto';
import { database } from './db';

const [emailArg, passwordArg, nameArg] = process.argv.slice(2);
const email = (emailArg || process.env.IMS_ADMIN_EMAIL || '').trim().toLowerCase();
const password = passwordArg || process.env.IMS_ADMIN_PASSWORD || '';
const name = (nameArg || process.env.IMS_ADMIN_NAME || '').trim();
if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || !name) {
  console.error('Usage: npm run setup:admin -- <email> <password-12-chars-minimum> <full-name>');
  process.exit(1);
}
if (database.prepare("SELECT id FROM users WHERE role='Main Admin' LIMIT 1").get()) {
  console.error('A main admin already exists.');
  process.exit(1);
}
const salt = randomBytes(16).toString('hex');
const hash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
database.prepare('INSERT INTO users(id,name,email,password_hash,role) VALUES(?,?,?,?,?)').run(randomUUID(), name, email, hash, 'Main Admin');
console.log(`Main admin created for ${email}. Keep the password private.`);
