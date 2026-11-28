/**
 * CRM layer: each company chooses where KamSathi tickets are recorded.
 *
 *   companies.crm_provider = 'salesforce' | 'servicenow' | 'none'
 *
 * Credentials never live in the database. They come from the environment (or a secret manager
 * that populates it), optionally per company: CRM_<COMPANY>_SALESFORCE_* overrides SALESFORCE_*.
 *
 * Every provider implements: upsert(ticket, link), fetchStatus(link), health().
 * The sync layer adds link bookkeeping, timeouts and "never block the worker" semantics.
 */
import { createSalesforceProvider, salesforceConfig } from './salesforce.js';
import { createServiceNowProvider, servicenowConfig } from './servicenow.js';

export const CRM_PROVIDERS = {
  salesforce: { label: 'Salesforce', record: 'Case', config: salesforceConfig, create: createSalesforceProvider, prefix: 'SALESFORCE' },
  servicenow: { label: 'ServiceNow', record: 'Incident', config: servicenowConfig, create: createServiceNowProvider, prefix: 'SERVICENOW' },
};

/** Storage for ticket <-> CRM record links. Swappable (SQLite today). */
export function sqliteLinkStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS crm_links (
    ticket_id TEXT NOT NULL, provider TEXT NOT NULL, external_id TEXT, external_number TEXT, external_status TEXT,
    synced_at TEXT, last_error TEXT, PRIMARY KEY (ticket_id, provider)
  )`);
  const get = db.prepare('SELECT * FROM crm_links WHERE ticket_id = ? AND provider = ?');
  const latest = db.prepare('SELECT * FROM crm_links WHERE ticket_id = ? AND external_id IS NOT NULL ORDER BY synced_at DESC LIMIT 1');
  const save = db.prepare(`INSERT INTO crm_links (ticket_id, provider, external_id, external_number, external_status, synced_at, last_error)
    VALUES (?,?,?,?,?,?,NULL) ON CONFLICT(ticket_id, provider) DO UPDATE SET external_id=excluded.external_id,
    external_number=excluded.external_number, external_status=excluded.external_status, synced_at=excluded.synced_at, last_error=NULL`);
  const err = db.prepare(`INSERT INTO crm_links (ticket_id, provider, last_error, synced_at) VALUES (?,?,?,?)
    ON CONFLICT(ticket_id, provider) DO UPDATE SET last_error=excluded.last_error`);
  return {
    get: (ticketId, provider) => get.get(ticketId, provider) ?? null,
    latest: (ticketId) => latest.get(ticketId) ?? null,
    save: (ticketId, provider, r) => save.run(ticketId, provider, r.external_id, r.external_number, r.external_status, new Date().toISOString()),
    error: (ticketId, provider, message) => err.run(ticketId, provider, String(message).slice(0, 500), new Date().toISOString()),
  };
}

export function createCrm({ store, env = process.env, fetchImpl = globalThis.fetch, providers = CRM_PROVIDERS }) {
  const cache = new Map();

  /** Provider instance for a company + provider name, using per-company credentials when present. */
  function provider(companyId, name) {
    const def = providers[name];
    if (!def) return null;
    const key = `${companyId}:${name}`;
    if (!cache.has(key)) {
      const scoped = `CRM_${String(companyId).toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${def.prefix}`;
      const hasScoped = Object.keys(env).some((k) => k.startsWith(`${scoped}_`));
      const cfg = def.config(env, hasScoped ? scoped : def.prefix);
      cache.set(key, def.create(cfg, fetchImpl));
    }
    return cache.get(key);
  }

  function describe(name) {
    const def = providers[name];
    return def ? { provider: name, label: def.label, record: def.record } : { provider: 'none', label: 'None', record: null };
  }

  /** Mirror a ticket to the company's CRM. Returns the link or null; never throws. */
  async function syncTicket(company, ticket) {
    const p = company && provider(company.id, company.crm_provider);
    if (!p?.configured) return null;
    try {
      const r = await p.upsert(ticket, store.get(ticket.id, p.name));
      store.save(ticket.id, p.name, r);
      return { provider: p.name, label: p.label, ...r };
    } catch (e) {
      store.error(ticket.id, p.name, e.message ?? e);
      return null;
    }
  }

  /** Read the record status back from the CRM the ticket was synced to. */
  async function pullStatus(company, ticketId) {
    const link = store.latest(ticketId);
    if (!link || !company) return null;
    const p = provider(company.id, link.provider);
    if (!p?.configured) return null;
    try {
      const r = await p.fetchStatus(link);
      store.save(ticketId, p.name, { ...link, ...r });
      return { provider: p.name, label: p.label, ...r };
    } catch {
      return null;
    }
  }

  async function health(company) {
    const name = company?.crm_provider ?? 'none';
    const base = describe(name);
    const p = company && provider(company.id, name);
    const available = Object.fromEntries(Object.keys(providers).map((n) => [n, !!provider(company?.id ?? 'default', n)?.configured]));
    if (!p) return { ...base, enabled: false, available };
    if (!p.configured) return { ...base, enabled: false, configured: false, available };
    try {
      return { ...base, enabled: true, configured: true, ok: true, ...(await p.health()), available };
    } catch (e) {
      return { ...base, enabled: true, configured: true, ok: false, error: String(e.message ?? e), available };
    }
  }

  return { syncTicket, pullStatus, health, describe, providers: Object.keys(providers) };
}
