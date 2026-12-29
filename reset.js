// Staff tool. "npm run reset" lists requests; "npm run reset -- student@email" makes a one-time link.
import { randomBytes, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
export const RESET_SQL = `CREATE TABLE IF NOT EXISTS resets(user_id INTEGER PRIMARY KEY REFERENCES users(id),requested TEXT,token TEXT UNIQUE,expires INTEGER);`;
export const sha = s => createHash('sha256').update(s).digest('hex');
export function createReset(db, email) {
  const u = db.prepare('SELECT id,name FROM users WHERE email=?').get(email.trim().toLowerCase());
  if (!u) return null;
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO resets(user_id,requested,token,expires) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET token=excluded.token,expires=excluded.expires').run(u.id, new Date().toISOString(), sha(token), Date.now() + 36e5);
  return { name: u.name, token };
}
if (import.meta.main) {
  const path = process.env.DB_PATH || import.meta.dirname + '/data/lab.db';
  if (!existsSync(path)) { console.error('No portal database yet. Start the portal first.'); process.exit(1); }
  const db = new DatabaseSync(path, { timeout: 5000 });
  db.exec(RESET_SQL);
  const email = process.argv[2];
  if (!email) {
    const list = db.prepare('SELECT u.name,u.email,r.requested FROM resets r JOIN users u ON u.id=r.user_id WHERE r.token IS NULL OR r.expires<? ORDER BY r.requested').all(Date.now());
    if (list.length) console.table(list.map(x => ({ ...x }))); else console.log('No password reset requests waiting.');
  } else {
    const r = createReset(db, email);
    if (!r) { console.error('No student account uses that email.'); process.exitCode = 1; }
    else console.log(`One-time link for ${r.name}, valid for 1 hour. Confirm who they are before sending it:\n${(process.env.BASE_URL || 'http://localhost:4300').replace(/\/$/, '')}/reset?token=${r.token}`);
  }
}
