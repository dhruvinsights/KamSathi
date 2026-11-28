import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS shifts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('operator','supervisor','technician')),
  site_id TEXT NOT NULL REFERENCES sites(id),
  department TEXT NOT NULL,
  shift_id TEXT NOT NULL REFERENCES shifts(id),
  preferred_language TEXT NOT NULL DEFAULT 'hi',
  skills TEXT NOT NULL DEFAULT '[]',
  supervisor_id TEXT,
  pin TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS machines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  aliases TEXT NOT NULL DEFAULT '[]',
  line TEXT NOT NULL,
  site_id TEXT NOT NULL REFERENCES sites(id),
  department TEXT NOT NULL,
  skill_group TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running','down','maintenance','idle')),
  assigned_worker_id TEXT REFERENCES workers(id),
  production_critical INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS machine_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine_id TEXT NOT NULL REFERENCES machines(id),
  type TEXT NOT NULL,
  note TEXT,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL UNIQUE,
  worker_id TEXT NOT NULL REFERENCES workers(id),
  machine_id TEXT NOT NULL REFERENCES machines(id),
  description TEXT NOT NULL,
  symptom TEXT,
  still_down INTEGER NOT NULL DEFAULT 0,
  safety_hazard INTEGER NOT NULL DEFAULT 0,
  priority TEXT NOT NULL CHECK (priority IN ('low','medium','high','critical')),
  status TEXT NOT NULL CHECK (status IN ('open','assigned','in_progress','resolved','closed')),
  assigned_team TEXT NOT NULL,
  assignee_id TEXT REFERENCES workers(id),
  recurring INTEGER NOT NULL DEFAULT 0,
  linked_ticket_ids TEXT NOT NULL DEFAULT '[]',
  language TEXT,
  source TEXT NOT NULL DEFAULT 'voice',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ticket_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id TEXT NOT NULL REFERENCES tickets(id),
  status TEXT NOT NULL,
  note TEXT,
  actor_id TEXT,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reassignments (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL UNIQUE,
  worker_id TEXT NOT NULL REFERENCES workers(id),
  from_machine_id TEXT NOT NULL REFERENCES machines(id),
  to_machine_id TEXT REFERENCES machines(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('approved','pending_supervisor','rejected')),
  policy_ref TEXT,
  decision_reason TEXT,
  decided_by TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_worker_id TEXT NOT NULL REFERENCES workers(id),
  from_worker_id TEXT REFERENCES workers(id),
  severity TEXT NOT NULL CHECK (severity IN ('info','high','emergency')),
  message TEXT NOT NULL,
  ref_id TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  session_id TEXT,
  worker_id TEXT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  input TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('success','denied','error','needs_confirmation')),
  result TEXT,
  latency_ms INTEGER,
  language TEXT
);
CREATE INDEX IF NOT EXISTS idx_tickets_machine ON tickets(machine_id, created_at);
CREATE INDEX IF NOT EXISTS idx_tickets_worker ON tickets(worker_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit(at);
`;

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Additive column migrations for databases created before the column existed. */
function migrate(db) {
  const cols = new Set(db.prepare('PRAGMA table_info(workers)').all().map((c) => c.name));
  // Self-signup: accounts start 'pending' until a supervisor approves them.
  if (!cols.has('status')) db.exec("ALTER TABLE workers ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  if (!cols.has('phone')) db.exec('ALTER TABLE workers ADD COLUMN phone TEXT');
  if (!cols.has('created_at')) db.exec('ALTER TABLE workers ADD COLUMN created_at TEXT');
  // Firebase Authentication identity (email + uid). PINs remain only for the offline demo login.
  if (!cols.has('email')) db.exec('ALTER TABLE workers ADD COLUMN email TEXT');
  if (!cols.has('firebase_uid')) db.exec('ALTER TABLE workers ADD COLUMN firebase_uid TEXT');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_workers_email ON workers(email)');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_workers_uid ON workers(firebase_uid)');
}

export const json = {
  parse(v, fallback = null) {
    if (v == null) return fallback;
    try { return JSON.parse(v); } catch { return fallback; }
  },
  str(v) { return v == null ? null : JSON.stringify(v); },
};

export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
