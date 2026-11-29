/**
 * CRM layer: each company chooses where KamSathi tickets are recorded.
 *
 *   companies.crm_provider = 'salesforce' | 'servicenow' | 'none'   (primary: voice CRM tools use it)
 *   companies.crm_mirrors  = ['servicenow', ...]                    (optional: tickets are copied here too)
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

/** Ticket <-> CRM record links, kept in the main store (Firestore in production). */
export function storeLinkStore(store) {
  const key = (ticketId, provider) => `${ticketId}__${provider}`;
  return {
    get: (ticketId, provider) => store.get('crm_links', key(ticketId, provider)),
    latest: async (ticketId) => (await store.query('crm_links', [['ticket_id', '==', ticketId]]))
      .filter((l) => l.external_id).sort((a, b) => (a.synced_at < b.synced_at ? 1 : -1))[0] ?? null,
    save: (ticketId, provider, r) => store.set('crm_links', key(ticketId, provider), {
      ticket_id: ticketId, provider, external_id: r.external_id, external_number: r.external_number ?? null,
      external_status: r.external_status ?? null, synced_at: new Date().toISOString(), last_error: null,
    }),
    error: async (ticketId, provider, message) => {
      const cur = await store.get('crm_links', key(ticketId, provider));
      await store.set('crm_links', key(ticketId, provider), {
        ticket_id: ticketId, provider, external_id: cur?.external_id ?? null, external_number: cur?.external_number ?? null,
        external_status: cur?.external_status ?? null, synced_at: cur?.synced_at ?? new Date().toISOString(),
        last_error: String(message).slice(0, 500),
      });
    },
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

  /** CRMs a company's tickets go to: its primary CRM first, then any extra mirrors (crm_mirrors). */
  function targets(company) {
    if (!company) return [];
    const names = [company.crm_provider, ...(Array.isArray(company.crm_mirrors) ? company.crm_mirrors : [])];
    return [...new Set(names)].filter((n) => providers[n]).map((n) => provider(company.id, n)).filter((p) => p?.configured);
  }

  async function syncOne(p, ticket) {
    try {
      const r = await p.upsert(ticket, await store.get(ticket.id, p.name));
      await store.save(ticket.id, p.name, r);
      return { provider: p.name, label: p.label, ...r };
    } catch (e) {
      await store.error(ticket.id, p.name, e.message ?? e).catch(() => {});
      return null;
    }
  }

  /**
   * Mirror a ticket to every CRM the company records in. Returns the primary CRM's link (or the
   * first that succeeded) with `all` listing every successful link, or null; never throws.
   */
  async function syncTicket(company, ticket) {
    const links = (await Promise.all(targets(company).map((p) => syncOne(p, ticket)))).filter(Boolean);
    if (!links.length) return null;
    return { ...links[0], all: links };
  }

  /** Read the record status back, preferring the company's primary CRM when the ticket is there. */
  async function pullStatus(company, ticketId) {
    if (!company) return null;
    const primary = await store.get(ticketId, company.crm_provider);
    const link = primary?.external_id ? primary : await store.latest(ticketId);
    if (!link) return null;
    const p = provider(company.id, link.provider);
    if (!p?.configured) return null;
    try {
      const r = await p.fetchStatus(link);
      await store.save(ticketId, p.name, { ...link, ...r });
      return { provider: p.name, label: p.label, ...r };
    } catch {
      return null;
    }
  }

  async function check(company, name) {
    const base = describe(name);
    const p = company && provider(company.id, name);
    if (!p) return { ...base, enabled: false };
    if (!p.configured) return { ...base, enabled: false, configured: false };
    try {
      return { ...base, enabled: true, configured: true, ok: true, ...(await p.health()) };
    } catch (e) {
      return { ...base, enabled: true, configured: true, ok: false, error: String(e.message ?? e) };
    }
  }

  async function health(company) {
    const name = company?.crm_provider ?? 'none';
    const available = Object.fromEntries(Object.keys(providers).map((n) => [n, !!provider(company?.id ?? 'default', n)?.configured]));
    const mirrorNames = [...new Set(Array.isArray(company?.crm_mirrors) ? company.crm_mirrors : [])].filter((n) => providers[n] && n !== name);
    const mirrors = await Promise.all(mirrorNames.map((n) => check(company, n)));
    return { ...(await check(company, name)), mirrors, available };
  }

  /** Runs a CRM operation (search, overview, list, create, update, note) for the company's provider. */
  async function operate(company, op, ...args) {
    const p = company && provider(company.id, company.crm_provider);
    if (!p?.configured || !p.ops?.[op]) {
      const e = new Error(company?.crm_provider === 'none' || !company ? 'No CRM is connected for this company' : `${p?.label ?? 'CRM'} is not set up on this server`);
      e.code = 'crm_not_connected';
      throw e;
    }
    return { provider: p.name, label: p.label, result: await p.ops[op](...args) };
  }

  return { syncTicket, pullStatus, health, describe, operate, providers: Object.keys(providers) };
}
