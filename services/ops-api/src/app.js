import express from 'express';
import cors from 'cors';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { createDomain, DomainError, shape } from './domain.js';
import { createCrm, sqliteLinkStore, CRM_PROVIDERS } from './crm/index.js';
import { firebaseAuth, looksLikeJwt } from './auth/firebase.js';
import { createPolicyIndex } from './policies.js';
import { json } from './db.js';

export function createApp({ db, config }) {
  const events = new EventEmitter();
  events.setMaxListeners(200);
  const domain = createDomain(db, events);
  // Companies choose their CRM; sites belong to a company.
  db.exec(`CREATE TABLE IF NOT EXISTS companies (id TEXT PRIMARY KEY, name TEXT NOT NULL, crm_provider TEXT NOT NULL DEFAULT 'none')`);
  if (!db.prepare('PRAGMA table_info(sites)').all().some((c) => c.name === 'company_id')) db.exec('ALTER TABLE sites ADD COLUMN company_id TEXT');
  if (!db.prepare('SELECT 1 FROM companies LIMIT 1').get()) {
    db.prepare('INSERT INTO companies (id, name, crm_provider) VALUES (?,?,?)').run('COMP-01', 'Chakan Industries', CRM_PROVIDERS[config.defaultCrm] ? config.defaultCrm : 'none');
  }
  db.exec("UPDATE sites SET company_id = 'COMP-01' WHERE company_id IS NULL");
  const companyOf = (workerId) => db.prepare(`SELECT c.* FROM companies c JOIN sites s ON s.company_id = c.id
    JOIN workers w ON w.site_id = s.id WHERE w.id = ?`).get(workerId) ?? null;
  const crm = createCrm({ store: sqliteLinkStore(db), env: config.env ?? process.env });
  const policies = createPolicyIndex(config.policiesDir);

  // ---------- auth ----------
  const sign = (workerId) => createHmac('sha256', `${config.serviceKey}:token`).update(workerId).digest('base64url');
  const issueToken = (workerId) => `${workerId}.${sign(workerId)}`;
  const safeEq = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

  const firebase = config.firebase ?? firebaseAuth(config.firebaseProjectId);
  const byUid = db.prepare('SELECT * FROM workers WHERE firebase_uid = ?');
  const byEmail = db.prepare('SELECT * FROM workers WHERE lower(email) = ?');

  /** Maps a verified Firebase identity to its worker, linking the uid on first sign-in. */
  function workerForIdentity(id) {
    let w = byUid.get(id.uid);
    if (!w && id.email) {
      w = byEmail.get(id.email);
      if (w && !w.firebase_uid) db.prepare('UPDATE workers SET firebase_uid = ? WHERE id = ?').run(id.uid, w.id);
    }
    return w ?? null;
  }

  function statusError(w) {
    if (!w) return new DomainError(404, 'not_registered', 'No KamSathi profile for this account yet. Please complete signup');
    if (w.status === 'pending') return new DomainError(403, 'pending_approval', 'Your account is waiting for supervisor approval');
    if (w.status === 'rejected') return new DomainError(403, 'signup_rejected', 'Your signup was not approved. Please contact your supervisor');
    return null;
  }

  async function authenticate(req) {
    const serviceKey = req.get('x-service-key');
    if (serviceKey) {
      if (!safeEq(serviceKey, config.serviceKey)) throw new DomainError(401, 'unauthorized', 'Invalid service key');
      const workerId = req.get('x-worker-id');
      if (!workerId) throw new DomainError(400, 'invalid_input', 'x-worker-id is required with a service key');
      return { actor: shape.worker(domain.getWorker(workerId)), via: 'agent' };
    }
    const header = req.get('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : req.query.token;
    if (!token) throw new DomainError(401, 'unauthorized', 'Missing credentials');
    if (looksLikeJwt(token)) {
      if (!firebase) throw new DomainError(401, 'unauthorized', 'Firebase sign-in is not configured on this server');
      let id;
      try { id = await firebase.verify(String(token)); } catch { throw new DomainError(401, 'unauthorized', 'Session expired. Please sign in again'); }
      const w = workerForIdentity(id);
      const err = statusError(w);
      if (err) throw err;
      return { actor: shape.worker(w), via: 'app', identity: id };
    }
    if (!config.allowPinLogin) throw new DomainError(401, 'unauthorized', 'Invalid token');
    const [workerId, sig] = String(token).split('.');
    if (!workerId || !sig || !safeEq(sig, sign(workerId))) throw new DomainError(401, 'unauthorized', 'Invalid token');
    const actor = shape.worker(domain.getWorker(workerId));
    if (actor.status !== 'active') throw new DomainError(401, 'unauthorized', 'Account is not active');
    return { actor, via: 'app' };
  }

  const requireAuth = async (req, _res, next) => {
    try {
      Object.assign(req, await authenticate(req));
      req.sessionId = req.get('x-session-id') ?? null;
      req.language = req.get('x-language') ?? null;
      next();
    } catch (e) { next(e); }
  };
  const requireRole = (...roles) => (req, _res, next) =>
    next(roles.includes(req.actor.role) ? undefined : new DomainError(403, 'forbidden', `Requires role: ${roles.join(' or ')}`));

  // ---------- audit ----------
  const insertAudit = db.prepare(`INSERT INTO audit (at,session_id,worker_id,actor,action,input,outcome,result,latency_ms,language)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  function audit(req, action, input, outcome, result, latency) {
    const row = {
      at: new Date().toISOString(), session_id: req.sessionId, worker_id: req.actor?.id ?? null,
      actor: req.via ?? 'app', action, input, outcome, result, latency_ms: latency, language: req.language,
    };
    const r = insertAudit.run(row.at, row.session_id, row.worker_id, row.actor, action, json.str(input), outcome, json.str(result), latency, row.language);
    events.emit('audit', { id: Number(r.lastInsertRowid), ...row });
  }
  const outcomeFor = (e) => (e.code === 'confirmation_required' ? 'needs_confirmation' : e.status === 403 ? 'denied' : 'error');

  /** Wraps an action handler so every call (success or failure) leaves an audit record. */
  const act = (action, fn, { status = 200 } = {}) => async (req, res, next) => {
    const t0 = performance.now();
    const input = { ...req.params, ...req.query, ...(req.body ?? {}) };
    delete input.token;
    try {
      const result = await fn(req);
      audit(req, action, input, 'success', result?.receipt ?? null, Math.round(performance.now() - t0));
      res.status(status).json(result);
    } catch (e) {
      if (e instanceof DomainError) audit(req, action, input, outcomeFor(e), { code: e.code, message: e.message }, Math.round(performance.now() - t0));
      next(e);
    }
  };

  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'kamsathi-ops-api', policies: policies.size, auth: { firebase: !!firebase, pin_login: config.allowPinLogin } }));

  // Demo login: profiles are seeded and listed so judges can sign in on any phone.
  app.get('/v1/auth/demo-profiles', (_req, res) => {
    res.json(db.prepare("SELECT id, name, role, department, preferred_language FROM workers WHERE status = 'active' ORDER BY role DESC, id").all());
  });
  app.post('/v1/auth/login', (req, res, next) => {
    const { worker_id, pin } = req.body ?? {};
    const w = worker_id && db.prepare('SELECT * FROM workers WHERE id = ?').get(String(worker_id).toUpperCase());
    if (!w || String(pin) !== w.pin) return next(new DomainError(401, 'unauthorized', 'Invalid worker ID or PIN'));
    if (w.status === 'pending') return next(new DomainError(403, 'pending_approval', 'Your account is waiting for supervisor approval'));
    if (w.status === 'rejected') return next(new DomainError(403, 'signup_rejected', 'Your signup was not approved. Please contact your supervisor'));
    res.json({ token: issueToken(w.id), worker: shape.worker(w) });
  });

  // Self-signup: creates a pending operator that a supervisor at the same site must approve.
  app.get('/v1/auth/signup-options', (_req, res) => res.json(domain.signupOptions()));
  app.post('/v1/auth/signup', async (req, res, next) => {
    try {
      const header = req.get('authorization') ?? '';
      const bearer = header.startsWith('Bearer ') ? header.slice(7) : null;
      let identity = null;
      if (bearer && looksLikeJwt(bearer)) {
        if (!firebase) throw new DomainError(401, 'unauthorized', 'Firebase sign-in is not configured on this server');
        try { identity = await firebase.verify(bearer); } catch { throw new DomainError(401, 'unauthorized', 'Session expired. Please sign in again'); }
        if (workerForIdentity(identity)) throw new DomainError(409, 'already_registered', 'This account already has a KamSathi profile');
      } else if (!config.allowPinLogin) {
        throw new DomainError(401, 'unauthorized', 'Sign in with your email first');
      }
      res.status(201).json(domain.signup(req.body ?? {}, identity));
    } catch (e) { next(e); }
  });

  // Firebase session check: who am I, and am I allowed in yet?
  app.get('/v1/auth/session', async (req, res, next) => {
    try {
      const header = req.get('authorization') ?? '';
      const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';
      if (!firebase || !looksLikeJwt(bearer)) throw new DomainError(401, 'unauthorized', 'Missing Firebase session');
      let id;
      try { id = await firebase.verify(bearer); } catch { throw new DomainError(401, 'unauthorized', 'Session expired. Please sign in again'); }
      const w = workerForIdentity(id);
      const err = statusError(w);
      if (err) throw err;
      res.json({ worker: shape.worker(w) });
    } catch (e) { next(e); }
  });

  const v1 = express.Router();
  v1.use(requireAuth);

  v1.get('/signups', requireRole('supervisor'), (req, res) => res.json(domain.listSignups(req.actor)));
  v1.post('/signups/:id/decision', requireRole('supervisor'), act('decide_signup', (req) =>
    domain.decideSignup(req.actor, req.params.id.toUpperCase(), req.body?.approve === true)));

  v1.get('/me/context', act('get_worker_context', (req) => domain.workerContext(req.actor.id)));
  v1.get('/machines', requireRole('supervisor', 'technician'), (req, res) =>
    res.json(db.prepare('SELECT * FROM machines WHERE site_id = ? ORDER BY id').all(req.actor.site_id).map(shape.machine)));
  v1.get('/machines/resolve', act('resolve_machine', (req) => ({ matches: domain.resolveMachine(req.actor.site_id, req.query.q) })));
  v1.get('/machines/:id/status', act('get_machine_status', (req) => domain.machineStatus(req.params.id.toUpperCase())));
  v1.get('/machines/:id/incidents', act('find_previous_incidents', (req) => ({
    incidents: domain.previousIncidents(req.params.id.toUpperCase(), Number(req.query.days ?? config.recurringWindowDays)),
  })));

  v1.post('/tickets', act('create_maintenance_ticket', async (req) => {
    const result = domain.createTicket(req.actor.id, {
      ...req.body, machine_id: String(req.body?.machine_id ?? '').toUpperCase(), language: req.body?.language ?? req.language,
    });
    // Mirror to the company's CRM; a CRM outage never fails the worker's report.
    const link = await crm.syncTicket(companyOf(req.actor.id), { ...result.ticket, machine_name: result.receipt.machine });
    if (link) result.receipt.crm_record = { provider: link.provider, label: link.label, number: link.external_number };
    return result;
  }, { status: 201 }));
  v1.get('/tickets', (req, res) => res.json(domain.listTickets(req.actor, { workerId: req.query.worker_id, status: req.query.status })));
  v1.get('/tickets/:id', act('get_ticket_status', async (req) => {
    const ticket = domain.getTicket(req.actor, req.params.id);
    const r = await crm.pullStatus(companyOf(ticket.worker_id), ticket.id);
    const crmRecord = r && { provider: r.provider, label: r.label, number: r.external_number, status: r.external_status };
    if (r?.local_status && r.local_status !== ticket.status && !['resolved', 'closed'].includes(ticket.status)) {
      // The record was progressed in the CRM: reflect it locally so the worker hears the truth.
      const now = new Date().toISOString();
      db.prepare('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?').run(r.local_status, now, ticket.id);
      db.prepare('INSERT INTO ticket_events (ticket_id,status,note,actor_id,at) VALUES (?,?,?,?,?)')
        .run(ticket.id, r.local_status, `Updated in ${r.label} ${r.external_number}: ${r.external_status}`, r.provider, now);
      return { ...domain.getTicket(req.actor, req.params.id), crm_record: crmRecord };
    }
    return crmRecord ? { ...ticket, crm_record: crmRecord } : ticket;
  }));
  v1.patch('/tickets/:id', act('update_ticket_status', async (req) => {
    const updated = domain.updateTicketStatus(req.actor, req.params.id.toUpperCase(), req.body?.status, req.body?.note);
    await crm.syncTicket(companyOf(updated.worker_id), updated);
    return updated;
  }));

  // Company CRM choice: supervisors pick Salesforce, ServiceNow or none for their company.
  v1.get('/company/crm', requireRole('supervisor', 'technician'), async (req, res) => {
    const company = companyOf(req.actor.id);
    res.json({ company: company && { id: company.id, name: company.name }, ...(await crm.health(company)),
      options: ['none', ...crm.providers].map((p) => crm.describe(p)) });
  });
  v1.put('/company/crm', requireRole('supervisor'), act('set_crm_provider', async (req) => {
    const provider = String(req.body?.provider ?? '');
    if (provider !== 'none' && !crm.providers.includes(provider)) throw new DomainError(400, 'invalid_input', `provider must be one of none, ${crm.providers.join(', ')}`);
    const company = companyOf(req.actor.id);
    db.prepare('UPDATE companies SET crm_provider = ? WHERE id = ?').run(provider, company.id);
    return { receipt: { action: 'crm_provider_changed', provider }, ...(await crm.health({ ...company, crm_provider: provider })) };
  }));

  v1.post('/reassignments', act('request_machine_reassignment', (req) => domain.requestReassignment(req.actor.id, {
    ...req.body,
    from_machine_id: req.body?.from_machine_id?.toUpperCase(),
    to_machine_id: req.body?.to_machine_id?.toUpperCase(),
  }), { status: 201 }));
  v1.get('/reassignments', (req, res) => res.json(domain.listReassignments(req.actor, req.query.status)));
  v1.post('/reassignments/:id/decision', requireRole('supervisor'), act('decide_reassignment', (req) =>
    domain.decideReassignment(req.actor, req.params.id.toUpperCase(), req.body?.approve === true, req.body?.reason)));

  v1.post('/escalations', act('notify_supervisor', (req) => domain.notifySupervisor(req.actor.id, req.body ?? {}), { status: 201 }));
  v1.get('/notifications', (req, res) => res.json(domain.listNotifications(req.actor)));

  v1.get('/policies', (_req, res) => res.json(policies.documents));
  v1.get('/policies/search', act('search_workplace_policy', (req) => {
    const results = policies.search(String(req.query.q ?? ''), { site: req.actor.site_id, limit: Number(req.query.limit ?? 3) });
    return { query: req.query.q, found: results.length > 0, results };
  }));

  // Session lifecycle events from the agent (session start, language switch, end) for metrics.
  v1.post('/sessions/events', (req, res) => {
    if (req.via !== 'agent') return res.status(403).json({ error: 'forbidden' });
    const { type, data } = req.body ?? {};
    if (!['session_started', 'session_ended', 'language_switched', 'emergency_detected'].includes(type)) {
      return res.status(400).json({ error: 'invalid_input', message: 'unknown event type' });
    }
    audit(req, type, data ?? null, 'success', null, 0);
    res.status(202).json({ ok: true });
  });

  v1.get('/audit', requireRole('supervisor'), (req, res) => {
    const limit = Math.min(Number(req.query.limit ?? 100), 500);
    const rows = req.query.session_id
      ? db.prepare('SELECT * FROM audit WHERE session_id = ? ORDER BY id DESC LIMIT ?').all(req.query.session_id, limit)
      : db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT ?').all(limit);
    res.json(rows.map((r) => ({ ...r, input: json.parse(r.input), result: json.parse(r.result) })));
  });
  v1.get('/audit/mine', (req, res) => {
    const rows = db.prepare("SELECT * FROM audit WHERE worker_id = ? AND action NOT IN ('session_started','session_ended') ORDER BY id DESC LIMIT 50").all(req.actor.id);
    res.json(rows.map((r) => ({ ...r, input: json.parse(r.input), result: json.parse(r.result) })));
  });

  v1.get('/metrics', requireRole('supervisor'), (_req, res) => {
    const one = (sql, ...p) => db.prepare(sql).get(...p);
    const actions = ['create_maintenance_ticket', 'request_machine_reassignment', 'notify_supervisor'];
    const placeholders = actions.map(() => '?').join(',');
    const completed = one(`SELECT COUNT(*) n FROM audit WHERE outcome='success' AND action IN (${placeholders})`, ...actions).n;
    const attempted = one(`SELECT COUNT(*) n FROM audit WHERE action IN (${placeholders})`, ...actions).n;
    const unconfirmedBlocked = one("SELECT COUNT(*) n FROM audit WHERE outcome='needs_confirmation'").n;
    const sessions = one("SELECT COUNT(DISTINCT session_id) n FROM audit WHERE action='session_started'").n;
    const ttt = one(`SELECT AVG((julianday(t.at) - julianday(s.at)) * 86400.0) secs FROM audit t
      JOIN audit s ON s.session_id = t.session_id AND s.action = 'session_started'
      WHERE t.action = 'create_maintenance_ticket' AND t.outcome = 'success'`).secs;
    res.json({
      sessions,
      actions_completed: completed,
      actions_attempted: attempted,
      unconfirmed_actions_blocked: unconfirmedBlocked,
      avg_seconds_to_ticket: ttt == null ? null : Math.round(ttt),
      tickets_by_status: db.prepare('SELECT status, COUNT(*) n FROM tickets GROUP BY status').all(),
      recurring_tickets: one('SELECT COUNT(*) n FROM tickets WHERE recurring = 1').n,
      voice_tickets_by_language: db.prepare("SELECT COALESCE(language,'unknown') language, COUNT(*) n FROM tickets GROUP BY 1").all(),
      tool_calls_by_outcome: db.prepare("SELECT outcome, COUNT(*) n FROM audit WHERE action NOT IN ('session_started','session_ended','language_switched') GROUP BY outcome").all(),
    });
  });

  // Server-sent events for live dashboard / app updates.
  v1.get('/events', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    const isSupervisor = req.actor.role !== 'operator';
    const send = (type) => (data) => {
      if (!isSupervisor && data.worker_id !== req.actor.id && data.to_worker_id !== req.actor.id) return;
      res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    const handlers = Object.fromEntries(['ticket', 'reassignment', 'notification', 'audit'].map((t) => [t, send(t)]));
    for (const [t, h] of Object.entries(handlers)) events.on(t, h);
    const ping = setInterval(() => res.write(': ping\n\n'), 20_000);
    req.on('close', () => {
      clearInterval(ping);
      for (const [t, h] of Object.entries(handlers)) events.off(t, h);
    });
  });

  app.use('/v1', v1);

  app.use((_req, res) => res.status(404).json({ error: 'not_found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof DomainError) return res.status(err.status).json({ error: err.code, message: err.message, details: err.details });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
    console.error(err);
    res.status(500).json({ error: 'internal_error', message: 'Unexpected server error' });
  });

  return { app, domain, policies, events };
}
