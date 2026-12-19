// Storage: SQLite with numbered migrations. The server copies the database before it applies a migration.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { ROOT } from './config.js';

const MIG_DIR = path.join(ROOT, 'server', 'migrations');

export async function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const file = path.join(dataDir, 'amendment.db');
  const existed = fs.existsSync(file);
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL)');
  const done = new Set(db.prepare('SELECT version FROM schema_migrations').all().map(r => r.version));
  const files = fs.readdirSync(MIG_DIR).filter(f => /^\d+_.+\.(sql|js)$/.test(f)).sort();
  const pending = files.filter(f => !done.has(parseInt(f, 10)));
  if (pending.length && existed && done.size) backup(db, dataDir, `before-v${parseInt(pending[pending.length - 1], 10)}`);
  for (const f of pending) {
    const version = parseInt(f, 10);
    db.exec('BEGIN');
    try {
      if (f.endsWith('.sql')) db.exec(fs.readFileSync(path.join(MIG_DIR, f), 'utf8'));
      else await (await import(pathToFileURL(path.join(MIG_DIR, f)).href)).up(db);
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(version, f, Date.now());
      db.exec('COMMIT');
      console.log(`[db] applied migration ${f}`);
    } catch (err) {
      db.exec('ROLLBACK');
      throw new Error(`Migration ${f} failed. The database did not change. ${err.message}`);
    }
  }
  try { fs.chmodSync(file, 0o600); } catch { /* not all file systems have modes */ }
  return db;
}

export function schemaVersion(db) {
  return db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get().v || 0;
}

export function backup(db, dataDir, label) {
  const dir = path.join(dataDir, 'backups');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const out = path.join(dir, `amendment-${stamp}-${label.replace(/[^a-z0-9-]/gi, '')}.db`);
  db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`);
  // Keep the 20 newest copies.
  const all = fs.readdirSync(dir).filter(f => f.endsWith('.db')).sort();
  for (const f of all.slice(0, Math.max(0, all.length - 20))) fs.unlinkSync(path.join(dir, f));
  return out;
}

export const getSetting = (db, key, fallback = null) => {
  const r = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return r ? JSON.parse(r.value) : fallback;
};
export const setSetting = (db, key, value) => {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
};
export const audit = (db, userId, action, detail = '', ip = '') => {
  db.prepare('INSERT INTO audit (at, user_id, action, detail, ip) VALUES (?, ?, ?, ?, ?)').run(Date.now(), userId ?? null, action, String(detail).slice(0, 2000), ip || '');
};
