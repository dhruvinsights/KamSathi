/**
 * Salesforce provider: a KamSathi maintenance ticket <-> a Salesforce Case.
 *
 * Upsert by the external id Case.KamSathi_Ticket_Id__c (idempotent). Auth: OAuth 2.0 client
 * credentials (External Client App) or a session token for local development.
 */
import { salesforceOperations } from './operations.js';
import { ticketDetails } from './describe.js';

const API = 'v62.0';
const PRIORITY = { critical: 'High', high: 'High', medium: 'Medium', low: 'Low' };
const TO_CASE_STATUS = { open: 'New', assigned: 'New', in_progress: 'Working', resolved: 'Closed', closed: 'Closed' };
const FROM_CASE_STATUS = { New: null, Working: 'in_progress', Escalated: 'in_progress', Closed: 'resolved' };

export function salesforceConfig(env = process.env, prefix = 'SALESFORCE') {
  const get = (k) => env[`${prefix}_${k}`];
  const instanceUrl = (get('INSTANCE_URL') ?? '').replace(/\/$/, '');
  const cfg = {
    instanceUrl, clientId: get('CLIENT_ID'), clientSecret: get('CLIENT_SECRET'), accessToken: get('ACCESS_TOKEN'),
    timeoutMs: Number(get('TIMEOUT_MS') ?? 3500),
    // New Cases are owned by the KamSathi technician's Salesforce user, else this Case queue (developer name).
    caseQueue: get('CASE_QUEUE') ?? 'KamSathi_Plant_Maintenance',
  };
  cfg.configured = !!instanceUrl && (!!cfg.accessToken || (!!cfg.clientId && !!cfg.clientSecret));
  return cfg;
}

export function createSalesforceProvider(cfg, fetchImpl = globalThis.fetch) {
  let token = cfg.accessToken ?? null;
  let tokenAt = 0;

  async function authToken(force = false) {
    if (cfg.accessToken && !force) return cfg.accessToken;
    if (!cfg.clientId) throw new Error('salesforce_auth_not_configured');
    if (token && !force && Date.now() - tokenAt < 50 * 60_000) return token;
    const body = new URLSearchParams({ grant_type: 'client_credentials', client_id: cfg.clientId, client_secret: cfg.clientSecret });
    const r = await fetchImpl(`${cfg.instanceUrl}/services/oauth2/token`, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(cfg.timeoutMs),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(`salesforce_auth_failed: ${j.error ?? r.status}`);
    token = j.access_token;
    tokenAt = Date.now();
    return token;
  }

  async function call(method, path, body, retried = false) {
    const t = await authToken();
    const r = await fetchImpl(`${cfg.instanceUrl}/services/data/${API}${path}`, {
      method, headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(cfg.timeoutMs),
    });
    if (r.status === 401 && !retried && cfg.clientId) { await authToken(true); return call(method, path, body, true); }
    const text = await r.text();
    const json = text ? JSON.parse(text) : {};
    if (!r.ok) throw new Error(`salesforce_${r.status}: ${Array.isArray(json) ? json[0]?.message : json.message ?? text}`);
    return json;
  }

  const owners = new Map();
  async function ownerFor(ticket) {
    const key = ticket.assignee_name ?? '';
    if (!owners.has(key)) {
      const esc = (v) => String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const pick = async (soql) => (await call('GET', `/query?q=${encodeURIComponent(soql)}`).catch(() => ({ records: [] }))).records?.[0]?.Id ?? null;
      owners.set(key, (ticket.assignee_name && await pick(`SELECT Id FROM User WHERE Name='${esc(ticket.assignee_name)}' AND IsActive=true LIMIT 1`))
        ?? (cfg.caseQueue && await pick(`SELECT Id FROM Group WHERE Type='Queue' AND DeveloperName='${esc(cfg.caseQueue)}' LIMIT 1`)) ?? null);
    }
    return owners.get(key);
  }

  return {
    ops: salesforceOperations(call),
    name: 'salesforce',
    label: 'Salesforce Case',
    configured: cfg.configured,

    /** Upsert; returns { external_id, external_number, external_status }. */
    async upsert(ticket, link) {
      const owner = !link?.external_id ? await ownerFor(ticket) : null;
      const send = (withOwner) => call('PATCH', `/sobjects/Case/KamSathi_Ticket_Id__c/${encodeURIComponent(ticket.id)}`, {
        Subject: `[${ticket.id}] ${ticket.machine_name ?? ticket.machine_id}: ${ticket.symptom || 'machine breakdown'}`.slice(0, 255),
        Description: ticketDetails(ticket).slice(0, 32000),
        Priority: PRIORITY[ticket.priority] ?? 'Medium',
        Status: TO_CASE_STATUS[ticket.status] ?? 'New',
        Origin: 'Voice',
        Type: 'Problem',
        Reason: ticket.recurring ? 'Existing problem' : 'New problem',
        Machine__c: ticket.machine_name ?? ticket.machine_id,
        Worker_Id__c: ticket.worker_id,
        Spoken_Language__c: ticket.language ?? null,
        Recurring_Fault__c: !!ticket.recurring,
        Linked_Tickets__c: (ticket.linked_ticket_ids ?? []).join(', ') || null,
        // Owner is chosen when the Case is created; reassignment in Salesforce is left alone.
        ...(withOwner && owner ? { OwnerId: owner } : {}),
      });
      // Never lose a ticket over routing: if the owner cannot be set, create the Case without it.
      const res = await send(true).catch((e) => {
        if (owner && /INSUFFICIENT_ACCESS|cross-reference|insufficient access/i.test(String(e.message))) return send(false);
        throw e;
      });
      const id = res.id ?? link?.external_id;
      const c = await call('GET', `/sobjects/Case/${id}?fields=CaseNumber,Status`);
      return { external_id: id, external_number: c.CaseNumber, external_status: c.Status };
    },

    async fetchStatus(link) {
      const c = await call('GET', `/sobjects/Case/${link.external_id}?fields=CaseNumber,Status`);
      return { external_number: c.CaseNumber, external_status: c.Status, local_status: FROM_CASE_STATUS[c.Status] ?? null };
    },

    async health() {
      try {
        const r = await call('GET', '/limits');
        return { api_requests_remaining: r?.DailyApiRequests?.Remaining ?? null };
      } catch (e) {
        // A least-privilege integration user cannot read org limits; a Case query proves the connection.
        if (!/salesforce_403/.test(String(e.message))) throw e;
        await call('GET', `/query?q=${encodeURIComponent('SELECT Id FROM Case LIMIT 1')}`);
        return { api_requests_remaining: null };
      }
    },
  };
}
