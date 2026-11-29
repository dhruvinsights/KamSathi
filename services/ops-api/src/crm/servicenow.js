/**
 * ServiceNow provider: a KamSathi maintenance ticket <-> a ServiceNow Incident (Table API).
 *
 * Uses the standard task fields correlation_id / correlation_display for the KamSathi reference, so
 * no customisation of the instance is needed. Auth: OAuth client credentials or basic auth
 * (personal developer instances).
 */
import { servicenowOperations } from './operations.js';
import { ticketDetails } from './describe.js';

const URGENCY = { critical: '1', high: '1', medium: '2', low: '3' };
const IMPACT = { critical: '1', high: '2', medium: '2', low: '3' };
// Incident state: 1 New, 2 In Progress, 3 On Hold, 6 Resolved, 7 Closed, 8 Canceled
const TO_STATE = { open: '1', assigned: '1', in_progress: '2', resolved: '6', closed: '7' };
const FROM_STATE = { 1: null, 2: 'in_progress', 3: 'in_progress', 6: 'resolved', 7: 'closed', 8: 'closed' };
const STATE_LABEL = { 1: 'New', 2: 'In Progress', 3: 'On Hold', 6: 'Resolved', 7: 'Closed', 8: 'Canceled' };

export function servicenowConfig(env = process.env, prefix = 'SERVICENOW') {
  const get = (k) => env[`${prefix}_${k}`];
  const instanceUrl = (get('INSTANCE_URL') ?? '').replace(/\/$/, '');
  const cfg = {
    instanceUrl, username: get('USERNAME'), password: get('PASSWORD'),
    clientId: get('CLIENT_ID'), clientSecret: get('CLIENT_SECRET'),
    timeoutMs: Number(get('TIMEOUT_MS') ?? 4000), closeCode: get('CLOSE_CODE'),
    // Incidents go to this assignment group; the KamSathi technician becomes assigned_to when they exist as a user.
    assignmentGroup: get('ASSIGNMENT_GROUP') ?? 'Plant Maintenance',
  };
  cfg.configured = !!instanceUrl && ((!!cfg.username && !!cfg.password) || (!!cfg.clientId && !!cfg.clientSecret));
  return cfg;
}

export function createServiceNowProvider(cfg, fetchImpl = globalThis.fetch) {
  let token = null;
  let tokenExp = 0;

  async function authHeader(force = false) {
    if (cfg.clientId && cfg.clientSecret) {
      if (!token || force || Date.now() > tokenExp) {
        const body = new URLSearchParams({ grant_type: 'client_credentials', client_id: cfg.clientId, client_secret: cfg.clientSecret });
        const r = await fetchImpl(`${cfg.instanceUrl}/oauth_token.do`, {
          method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(cfg.timeoutMs),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.access_token) throw new Error(`servicenow_auth_failed: ${j.error ?? r.status}`);
        token = j.access_token;
        tokenExp = Date.now() + Math.max(60, (j.expires_in ?? 1800) - 60) * 1000;
      }
      return `Bearer ${token}`;
    }
    return `Basic ${Buffer.from(`${cfg.username}:${cfg.password}`).toString('base64')}`;
  }

  async function call(method, path, body, retried = false) {
    const r = await fetchImpl(`${cfg.instanceUrl}/api/now${path}`, {
      method,
      headers: { authorization: await authHeader(), accept: 'application/json', 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });
    if (r.status === 401 && !retried && cfg.clientId) { await authHeader(true); return call(method, path, body, true); }
    const text = await r.text();
    const json = text ? JSON.parse(text) : {};
    if (!r.ok) throw new Error(`servicenow_${r.status}: ${[json?.error?.message, json?.error?.detail].filter(Boolean).join(' · ') || text.slice(0, 200)}`);
    return json.result;
  }

  const FIELDS = 'sys_id,number,state';

  // Names → sys_ids, looked up once per process (a missing group or user just leaves the field empty).
  const ids = new Map();
  async function idOf(table, field, value) {
    if (!value) return null;
    const key = `${table}:${value}`;
    if (!ids.has(key)) {
      const rows = await call('GET', `/table/${table}?sysparm_query=${field}=${encodeURIComponent(value)}^active=true&sysparm_fields=sys_id&sysparm_limit=1`).catch(() => []);
      ids.set(key, rows?.[0]?.sys_id ?? null);
    }
    return ids.get(key);
  }
  async function routing(ticket) {
    const [group, tech] = await Promise.all([idOf('sys_user_group', 'name', cfg.assignmentGroup), idOf('sys_user', 'name', ticket.assignee_name)]);
    return { ...(group ? { assignment_group: group } : {}), ...(tech ? { assigned_to: tech } : {}) };
  }

  function incidentFields(ticket) {
    const machine = ticket.machine_name ?? ticket.machine_id;
    const fields = {
      short_description: `[${ticket.id}] ${machine}: ${ticket.symptom || 'machine breakdown'}`.slice(0, 160),
      description: ticketDetails(ticket),
      urgency: URGENCY[ticket.priority] ?? '2',
      impact: IMPACT[ticket.priority] ?? '2',
      category: 'hardware',
      contact_type: 'phone',
      correlation_id: ticket.id,
      correlation_display: 'KamSathi',
      state: TO_STATE[ticket.status] ?? '1',
    };
    if (fields.state === '6' || fields.state === '7') {
      fields.close_code = closeCodes[0];
      fields.close_notes = 'Resolved in KamSathi';
    }
    return fields;
  }

  // Resolution codes differ between ServiceNow releases; try the configured one, then known names.
  const closeCodes = [...new Set([cfg.closeCode, 'Resolved – Permanent Fix Applied', 'Solution provided', 'Solved (Permanently)'].filter(Boolean))];
  async function write(method, path, fields) {
    for (let i = 0; ; i++) {
      try { return await call(method, path, fields); } catch (e) {
        const resolving = fields.close_code && /mandatory|close_code|Resolution code|Data Policy/i.test(String(e.message));
        if (!resolving || i >= closeCodes.length - 1) throw e;
        fields = { ...fields, close_code: closeCodes[i + 1] };
      }
    }
  }

  return {
    ops: servicenowOperations(call),
    name: 'servicenow',
    label: 'ServiceNow Incident',
    configured: cfg.configured,

    async upsert(ticket, link) {
      let sysId = link?.external_id;
      if (!sysId) {
        const found = await call('GET', `/table/incident?sysparm_query=correlation_id=${encodeURIComponent(ticket.id)}&sysparm_fields=${FIELDS}&sysparm_limit=1`);
        sysId = found?.[0]?.sys_id;
      }
      // Routing is set when the Incident is created; later reassignment in ServiceNow is left alone.
      const rec = sysId
        ? await write('PATCH', `/table/incident/${sysId}?sysparm_fields=${FIELDS}`, incidentFields(ticket))
        : await write('POST', `/table/incident?sysparm_fields=${FIELDS}`, { ...incidentFields(ticket), ...(await routing(ticket)) });
      return { external_id: rec.sys_id, external_number: rec.number, external_status: STATE_LABEL[rec.state] ?? rec.state };
    },

    async fetchStatus(link) {
      const rec = await call('GET', `/table/incident/${link.external_id}?sysparm_fields=${FIELDS}`);
      return { external_number: rec.number, external_status: STATE_LABEL[rec.state] ?? rec.state, local_status: FROM_STATE[rec.state] ?? null };
    },

    async health() {
      await call('GET', '/table/incident?sysparm_limit=1&sysparm_fields=sys_id');
      return {};
    },
  };
}
