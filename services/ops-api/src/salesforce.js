/**
 * Salesforce adapter: mirrors KamSathi maintenance tickets as Salesforce Cases.
 *
 * - Create / update: upsert by the external id Case.KamSathi_Ticket_Id__c (idempotent, no duplicates).
 * - Read-back: when a worker asks for status, the Case status in Salesforce wins, so a
 *   supervisor closing the Case in Salesforce is reflected in the app and in the agent's answer.
 * - Never blocks a worker: local ticket is created first; sync has a short timeout and failures
 *   are recorded, not thrown.
 *
 * Auth: OAuth 2.0 client credentials (External Client App) via SALESFORCE_CLIENT_ID / _SECRET,
 * or SALESFORCE_ACCESS_TOKEN for local development (e.g. from `sf org display`).
 */
const API = 'v62.0';

const PRIORITY = { critical: 'High', high: 'High', medium: 'Medium', low: 'Low' };
const TO_CASE_STATUS = { open: 'New', assigned: 'New', in_progress: 'Working', resolved: 'Closed', closed: 'Closed' };
const FROM_CASE_STATUS = { New: null, Working: 'in_progress', Escalated: 'in_progress', Closed: 'resolved' };

export function salesforceConfig(env = process.env) {
  const instanceUrl = (env.SALESFORCE_INSTANCE_URL ?? '').replace(/\/$/, '');
  const clientId = env.SALESFORCE_CLIENT_ID;
  const clientSecret = env.SALESFORCE_CLIENT_SECRET;
  const accessToken = env.SALESFORCE_ACCESS_TOKEN;
  return {
    instanceUrl, clientId, clientSecret, accessToken,
    timeoutMs: Number(env.SALESFORCE_TIMEOUT_MS ?? 3500),
    enabled: !!instanceUrl && (!!accessToken || (!!clientId && !!clientSecret)),
  };
}

export function createSalesforce(db, cfg = salesforceConfig(), fetchImpl = globalThis.fetch) {
  db.exec(`CREATE TABLE IF NOT EXISTS salesforce_links (
    ticket_id TEXT PRIMARY KEY, case_id TEXT, case_number TEXT, case_status TEXT,
    synced_at TEXT, last_error TEXT
  )`);
  const getLink = db.prepare('SELECT * FROM salesforce_links WHERE ticket_id = ?');
  const saveLink = db.prepare(`INSERT INTO salesforce_links (ticket_id, case_id, case_number, case_status, synced_at, last_error)
    VALUES (?,?,?,?,?,NULL)
    ON CONFLICT(ticket_id) DO UPDATE SET case_id=excluded.case_id, case_number=excluded.case_number,
      case_status=excluded.case_status, synced_at=excluded.synced_at, last_error=NULL`);
  const saveError = db.prepare(`INSERT INTO salesforce_links (ticket_id, last_error, synced_at) VALUES (?,?,?)
    ON CONFLICT(ticket_id) DO UPDATE SET last_error=excluded.last_error`);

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
      method,
      headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });
    if (r.status === 401 && !retried && cfg.clientId) {
      await authToken(true);
      return call(method, path, body, true);
    }
    const text = await r.text();
    const json = text ? JSON.parse(text) : {};
    if (!r.ok) throw new Error(`salesforce_${r.status}: ${Array.isArray(json) ? json[0]?.message : json.message ?? text}`);
    return json;
  }

  function caseFields(ticket, extra = {}) {
    return {
      Subject: `[${ticket.id}] ${extra.machineName ?? ticket.machine_id}: ${ticket.symptom || 'machine breakdown'}`.slice(0, 255),
      Description: ticket.description,
      Priority: PRIORITY[ticket.priority] ?? 'Medium',
      Status: TO_CASE_STATUS[ticket.status] ?? 'New',
      Origin: 'Voice',
      Type: 'Problem',
      Reason: ticket.recurring ? 'Existing problem' : 'New problem',
      Machine__c: extra.machineName ?? ticket.machine_id,
      Worker_Id__c: ticket.worker_id,
      Spoken_Language__c: ticket.language ?? null,
      Recurring_Fault__c: !!ticket.recurring,
      Linked_Tickets__c: (ticket.linked_ticket_ids ?? []).join(', ') || null,
    };
  }

  /** Upsert the Case for a ticket. Returns { case_id, case_number } or null on failure. */
  async function syncTicket(ticket, extra = {}) {
    if (!cfg.enabled) return null;
    try {
      const res = await call('PATCH', `/sobjects/Case/KamSathi_Ticket_Id__c/${encodeURIComponent(ticket.id)}`, caseFields(ticket, extra));
      const caseId = res.id ?? getLink.get(ticket.id)?.case_id;
      const c = await call('GET', `/sobjects/Case/${caseId}?fields=CaseNumber,Status`);
      saveLink.run(ticket.id, caseId, c.CaseNumber, c.Status, new Date().toISOString());
      return { case_id: caseId, case_number: c.CaseNumber, case_status: c.Status };
    } catch (e) {
      saveError.run(ticket.id, String(e.message ?? e).slice(0, 500), new Date().toISOString());
      return null;
    }
  }

  /** Pull the Case status from Salesforce; returns the local status it maps to (or null). */
  async function pullStatus(ticketId) {
    if (!cfg.enabled) return null;
    const link = getLink.get(ticketId);
    if (!link?.case_id) return null;
    try {
      const c = await call('GET', `/sobjects/Case/${link.case_id}?fields=CaseNumber,Status`);
      saveLink.run(ticketId, link.case_id, c.CaseNumber, c.Status, new Date().toISOString());
      return { case_number: c.CaseNumber, case_status: c.Status, local_status: FROM_CASE_STATUS[c.Status] ?? null };
    } catch {
      return null;
    }
  }

  async function health() {
    if (!cfg.enabled) return { enabled: false };
    try {
      const r = await call('GET', '/limits');
      return { enabled: true, ok: true, api_requests_remaining: r?.DailyApiRequests?.Remaining ?? null };
    } catch (e) {
      return { enabled: true, ok: false, error: String(e.message ?? e) };
    }
  }

  return { enabled: cfg.enabled, syncTicket, pullStatus, health, link: (id) => getLink.get(id) ?? null };
}
