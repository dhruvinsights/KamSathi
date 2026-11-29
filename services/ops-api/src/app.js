import express from 'express';
import cors from 'cors';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { createDomain, DomainError, shape } from './domain.js';
import { createCrm, storeLinkStore } from './crm/index.js';
import { WRITABLE } from './crm/operations.js';
import { firebaseAuth, looksLikeJwt } from './auth/firebase.js';
import { hashPin, verifyPin } from './auth/pin.js';
import { createPolicyIndex } from './policies.js';
import { createVertexEmbeddingProvider } from './embeddings.js';
import { createChatAlerts, formatAlert, isChatWebhook, URGENT } from './workspace/chat.js';
import { createWorkplace } from './workplace.js';

const ACTIONS = ['create_maintenance_ticket', 'request_machine_reassignment', 'notify_supervisor'];

export function createApp({ store, config }) {
  const events = new EventEmitter();
  events.setMaxListeners(200);
  const domain = createDomain(store, events);
  const crm = createCrm({ store: storeLinkStore(store), env: config.env ?? process.env });
  const embedder = config.knowledgeEmbeddings ? createVertexEmbeddingProvider({
    project: config.googleCloudProject, location: config.googleCloudLocation, model: config.knowledgeEmbeddingModel,
  }) : null;
  const policies = createPolicyIndex(config.policiesDir, { embedder });
  const chat = config.chat ?? createChatAlerts({ env: config.env ?? process.env });
  const workplace = createWorkplace({ store, domain, policies, events });
  const knowledgeReady = workplace.reindex().catch((e) => console.warn(`knowledge index: ${e.message}`));

  // Urgent notifications are also posted to the company's Google Chat space (never blocks the action).
  events.on('notification', async (n) => {
    if (!URGENT.has(n.severity)) return;
    try {
      const to = await store.get('workers', n.to_worker_id);
      await chat.send(await companyOf(n.to_worker_id), formatAlert(n, to?.name));
    } catch { /* logged by chat.send */ }
  });

  /** Company of a worker (via their site); companies choose their CRM. */
  async function companyOf(workerId) {
    const w = await store.get('workers', workerId);
    const site = w && await store.get('sites', w.site_id);
    return site?.company_id ? store.get('companies', site.company_id) : null;
  }

  /** A ticket with the names a CRM record should carry (worker, technician, machine, plant). */
  async function crmView(t) {
    const [w, tech, m] = await Promise.all([
      store.get('workers', t.worker_id), t.assignee_id ? store.get('workers', t.assignee_id) : null, store.get('machines', t.machine_id),
    ]);
    const site = w?.site_id ? await store.get('sites', w.site_id) : null;
    return { ...t, worker_name: w?.name ?? null, assignee_name: tech?.name ?? null, machine_name: m?.name ?? t.machine_name ?? t.machine_id,
      site_name: site?.name ?? null };
  }

  // ---------- auth ----------
  const sign = (workerId) => createHmac('sha256', `${config.serviceKey}:token`).update(workerId).digest('base64url');
  const issueToken = (workerId) => `${workerId}.${sign(workerId)}`;
  const safeEq = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const firebase = config.firebase ?? firebaseAuth(config.firebaseProjectId);

  /** Maps a verified Firebase identity to its worker, linking the uid on first sign-in. */
  async function workerForIdentity(id) {
    let w = (await store.query('workers', [['firebase_uid', '==', id.uid]], { limit: 1 }))[0];
    if (!w && id.email) {
      w = (await store.query('workers', [['email', '==', id.email]], { limit: 1 }))[0];
      if (w && !w.firebase_uid) await store.update('workers', w.id, { firebase_uid: id.uid });
    }
    return w ?? null;
  }

  function statusError(w) {
    if (!w) return new DomainError(404, 'not_registered', 'No KamSathi profile for this account yet. Please complete signup');
    if (w.status === 'pending') return new DomainError(403, 'pending_approval', 'Your account is waiting for supervisor approval');
    if (w.status === 'rejected') return new DomainError(403, 'signup_rejected', 'Your signup was not approved. Please contact your supervisor');
    return null;
  }

  async function verifyFirebase(token) {
    if (!firebase) throw new DomainError(401, 'unauthorized', 'Firebase sign-in is not configured on this server');
    try { return await firebase.verify(String(token)); } catch { throw new DomainError(401, 'unauthorized', 'Session expired. Please sign in again'); }
  }
  const bearerOf = (req) => { const h = req.get('authorization') ?? ''; return h.startsWith('Bearer ') ? h.slice(7) : null; };

  async function authenticate(req) {
    const serviceKey = req.get('x-service-key');
    if (serviceKey) {
      if (!safeEq(serviceKey, config.serviceKey)) throw new DomainError(401, 'unauthorized', 'Invalid service key');
      const workerId = req.get('x-worker-id');
      if (!workerId) throw new DomainError(400, 'invalid_input', 'x-worker-id is required with a service key');
      return { actor: shape.worker(await domain.getWorker(workerId)), via: 'agent' };
    }
    const token = bearerOf(req) ?? req.query.token;
    if (!token) throw new DomainError(401, 'unauthorized', 'Missing credentials');
    if (looksLikeJwt(token)) {
      const id = await verifyFirebase(token);
      const w = await workerForIdentity(id);
      const err = statusError(w);
      if (err) throw err;
      return { actor: shape.worker(w), via: 'app', identity: id };
    }
    if (!config.allowPinLogin) throw new DomainError(401, 'unauthorized', 'Invalid token');
    const [workerId, sig] = String(token).split('.');
    if (!workerId || !sig || !safeEq(sig, sign(workerId))) throw new DomainError(401, 'unauthorized', 'Invalid token');
    const actor = shape.worker(await domain.getWorker(workerId));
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
  /** Express 5 handles rejected promises; this keeps handlers short. */
  const h = (fn) => async (req, res, next) => { try { res.json(await fn(req)); } catch (e) { next(e); } };

  // ---------- audit ----------
  async function audit(req, action, input, outcome, result, latency) {
    const row = {
      at: new Date().toISOString(), session_id: req.auditAnonymous ? null : req.sessionId ?? null, worker_id: req.auditAnonymous ? null : req.actor?.id ?? null,
      actor: req.via ?? 'app', action, input: input ?? null, outcome, result: result ?? null, latency_ms: latency, language: req.language ?? null,
      trace_id: req.auditAnonymous ? null : req.traceContext?.trace_id ?? null,
      parent_span_id: req.auditAnonymous ? null : req.traceContext?.span_id ?? null,
    };
    const id = await store.add('audit', row);
    events.emit('audit', { id, ...row });
  }
  const outcomeFor = (e) => (e.code === 'confirmation_required' ? 'needs_confirmation' : e.status === 403 ? 'denied' : 'error');

  /** Wraps an action handler so every call (success or failure) leaves an audit record. */
  const act = (action, fn, { status = 200 } = {}) => async (req, res, next) => {
    const t0 = performance.now();
    const input = { ...req.params, ...req.query, ...(req.body ?? {}) };
    delete input.token;
    if (input.google_chat_webhook) input.google_chat_webhook = '[hidden]'; // webhook URLs carry a secret key
    // Uploaded documents are summarised, not copied, into the audit log.
    if (Array.isArray(input.documents)) input.documents = input.documents.slice(0, 50).map((d) => ({ title: d?.title, chars: String(d?.text ?? '').length }));
    // Anonymous complaints: the audit log (visible to supervisors) must not say who filed it.
    if (input.anonymous === true) { delete input.details; req.auditAnonymous = true; }
    try {
      const result = await fn(req);
      await audit(req, action, input, 'success', result?.receipt ?? null, Math.round(performance.now() - t0));
      res.status(status).json(result);
    } catch (e) {
      if (e instanceof DomainError) await audit(req, action, input, outcomeFor(e), { code: e.code, message: e.message }, Math.round(performance.now() - t0)).catch(() => {});
      next(e);
    }
  };

  const app = express();
  app.disable('x-powered-by');
  // Production lists the admin portal origins; development allows any origin.
  app.use(cors(config.corsOrigins?.length ? { origin: config.corsOrigins, credentials: false } : undefined));
  app.use((req, _res, next) => {
    const header = req.get('traceparent') ?? '';
    const match = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i.exec(header);
    req.traceContext = match && match[1] !== '00000000000000000000000000000000'
      && match[2] !== '0000000000000000'
      ? { trace_id: match[1].toLowerCase(), span_id: match[2].toLowerCase(), flags: match[3].toLowerCase() }
      : null;
    next();
  });
  const smallJson = express.json({ limit: '100kb' });
  const bulkJson = express.json({ limit: '12mb' }); // knowledge uploads (many documents at once)
  app.use((req, res, next) => (req.path === '/v1/knowledge' && req.method === 'POST' ? bulkJson : smallJson)(req, res, next));

  app.get('/health', (_req, res) => res.json({
    ok: true, service: 'kamsathi-ops-api', policies: policies.size, store: store.kind,
    auth: { firebase: !!firebase, pin_login: config.allowPinLogin },
  }));

  // Demo login: profiles are seeded and listed so judges can sign in on any phone.
  app.post('/v1/auth/login', async (req, res, next) => {
    try {
      if (!config.allowPinLogin) throw new DomainError(403, 'pin_login_disabled', 'Sign in with your email and password');
      const { worker_id, pin } = req.body ?? {};
      const w = worker_id && await store.get('workers', String(worker_id).toUpperCase());
      if (!w || !verifyPin(pin, w.pin_hash)) throw new DomainError(401, 'unauthorized', 'Invalid worker ID or PIN');
      const err = statusError(w);
      if (err) throw err;
      res.json({ token: issueToken(w.id), worker: shape.worker(w) });
    } catch (e) { next(e); }
  });

  // Self-signup: creates a pending operator that a supervisor at the same site must approve.
  app.get('/v1/auth/signup-options', h(() => domain.signupOptions()));
  // A Google-authenticated user can create a new company workspace and becomes its first supervisor.
  app.post('/v1/auth/supervisor-onboarding', async (req, res, next) => {
    try {
      const bearer = bearerOf(req) ?? '';
      if (!looksLikeJwt(bearer)) throw new DomainError(401, 'unauthorized', 'Sign in with Google first');
      const identity = await verifyFirebase(bearer);
      if (!identity.email_verified) throw new DomainError(403, 'email_not_verified', 'Verify your Google email before creating a company workspace');
      if (await workerForIdentity(identity)) throw new DomainError(409, 'already_registered', 'This Google account already has a KamSathi profile');
      res.status(201).json({ worker: await domain.createSupervisorCompany(identity, req.body ?? {}) });
    } catch (e) { next(e); }
  });
  app.post('/v1/auth/signup', async (req, res, next) => {
    try {
      const bearer = bearerOf(req);
      let identity = null;
      if (bearer && looksLikeJwt(bearer)) {
        identity = await verifyFirebase(bearer);
        if (await workerForIdentity(identity)) throw new DomainError(409, 'already_registered', 'This account already has a KamSathi profile');
      } else if (!config.allowPinLogin) {
        throw new DomainError(401, 'unauthorized', 'Sign in with your email first');
      }
      res.status(201).json(await domain.signup(req.body ?? {}, identity, hashPin));
    } catch (e) { next(e); }
  });

  // Firebase session check: who am I, and am I allowed in yet?
  app.get('/v1/auth/session', h(async (req) => {
    const bearer = bearerOf(req) ?? '';
    if (!looksLikeJwt(bearer)) throw new DomainError(401, 'unauthorized', 'Missing Firebase session');
    const w = await workerForIdentity(await verifyFirebase(bearer));
    const err = statusError(w);
    if (err) throw err;
    return { worker: shape.worker(w) };
  }));

  const v1 = express.Router();
  v1.use(requireAuth);

  v1.get('/signups', requireRole('supervisor'), h((req) => domain.listSignups(req.actor)));
  v1.post('/signups/:id/decision', requireRole('supervisor'), act('decide_signup', (req) =>
    domain.decideSignup(req.actor, req.params.id.toUpperCase(), req.body?.approve === true)));

  v1.get('/workers', requireRole('supervisor', 'technician'), h(async (req) =>
    (await store.query('workers', [['site_id', '==', req.actor.site_id]])).map(shape.worker).sort((a, b) => a.id.localeCompare(b.id))));
  v1.put('/me/avatar', h((req) => domain.setAvatar(req.actor.id, req.body?.avatar ?? null)));
  v1.get('/me/context', act('get_worker_context', (req) => domain.workerContext(req.actor.id)));
  v1.get('/machines', requireRole('supervisor', 'technician'), h(async (req) =>
    (await store.query('machines', [['site_id', '==', req.actor.site_id]])).sort((a, b) => (a.id < b.id ? -1 : 1)).map(shape.machine)));
  v1.get('/machines/resolve', act('resolve_machine', async (req) => ({ matches: await domain.resolveMachine(req.actor.site_id, req.query.q) })));
  v1.get('/machines/:id/status', act('get_machine_status', (req) => domain.machineStatus(req.params.id.toUpperCase())));
  v1.get('/machines/:id/incidents', act('find_previous_incidents', async (req) => ({
    incidents: await domain.previousIncidents(req.params.id.toUpperCase(), Number(req.query.days ?? config.recurringWindowDays)),
  })));

  v1.post('/tickets', act('create_maintenance_ticket', async (req) => {
    const result = await domain.createTicket(req.actor.id, {
      ...req.body, machine_id: String(req.body?.machine_id ?? '').toUpperCase(), language: req.body?.language ?? req.language,
    });
    // Mirror to the company's CRM; a CRM outage never fails the worker's report.
    const link = await crm.syncTicket(await companyOf(req.actor.id), await crmView(result.ticket));
    if (link) {
      result.receipt.crm_record = { provider: link.provider, label: link.label, number: link.external_number };
      result.receipt.crm_records = link.all.map((l) => ({ provider: l.provider, label: l.label, number: l.external_number }));
    }
    return result;
  }, { status: 201 }));
  v1.get('/tickets', h((req) => domain.listTickets(req.actor, { workerId: req.query.worker_id, status: req.query.status })));
  v1.get('/tickets/:id', act('get_ticket_status', async (req) => {
    const ticket = await domain.getTicket(req.actor, req.params.id);
    const r = await crm.pullStatus(await companyOf(ticket.worker_id), ticket.id);
    const crmRecord = r && { provider: r.provider, label: r.label, number: r.external_number, status: r.external_status };
    if (r?.local_status && r.local_status !== ticket.status && !['resolved', 'closed'].includes(ticket.status)) {
      // The record was progressed in the CRM: reflect it locally so the worker hears the truth.
      await domain.applyTicketStatus(ticket.id, r.local_status, `Updated in ${r.label} ${r.external_number}: ${r.external_status}`, r.provider);
      const fresh = await domain.getTicket(req.actor, req.params.id);
      // Carry the change to the company's other CRMs so every record agrees.
      await crm.syncTicket(await companyOf(ticket.worker_id), await crmView(fresh));
      return { ...fresh, crm_record: crmRecord };
    }
    return crmRecord ? { ...ticket, crm_record: crmRecord } : ticket;
  }));
  v1.patch('/tickets/:id', act('update_ticket_status', async (req) => {
    const updated = await domain.updateTicketStatus(req.actor, req.params.id.toUpperCase(), req.body?.status, req.body?.note);
    await crm.syncTicket(await companyOf(updated.worker_id), await crmView(updated));
    return updated;
  }));

  // Company CRM choice: supervisors pick Salesforce, ServiceNow or none for their company.
  v1.get('/company/crm', requireRole('supervisor', 'technician'), h(async (req) => {
    const company = await companyOf(req.actor.id);
    return { company: company && { id: company.id, name: company.name }, crm_mirrors: company?.crm_mirrors ?? [], ...(await crm.health(company)),
      options: ['none', ...crm.providers].map((p) => crm.describe(p)) };
  }));
  v1.put('/company/crm', requireRole('supervisor'), act('set_crm_provider', async (req) => {
    const company = await companyOf(req.actor.id);
    const provider = String(req.body?.provider ?? company?.crm_provider ?? 'none');
    if (provider !== 'none' && !crm.providers.includes(provider)) throw new DomainError(400, 'invalid_input', `provider must be one of none, ${crm.providers.join(', ')}`);
    let mirrors = Array.isArray(company?.crm_mirrors) ? company.crm_mirrors : [];
    if (req.body?.mirrors !== undefined) {
      if (!Array.isArray(req.body.mirrors) || req.body.mirrors.some((m) => !crm.providers.includes(m))) {
        throw new DomainError(400, 'invalid_input', `mirrors must be a list drawn from ${crm.providers.join(', ')}`);
      }
      mirrors = req.body.mirrors;
    }
    mirrors = [...new Set(mirrors)].filter((m) => m !== provider);
    await store.update('companies', company.id, { crm_provider: provider, crm_mirrors: mirrors });
    return { receipt: { action: 'crm_provider_changed', provider, mirrors },
      ...(await crm.health({ ...company, crm_provider: provider, crm_mirrors: mirrors })) };
  }));

  // Google Workspace: Chat alerts are sent by the server; Calendar, Sheets and Gmail run in the
  // supervisor's browser with their own Google sign-in, so the server never holds Google tokens.
  v1.get('/company/workspace', requireRole('supervisor', 'technician'), h(async (req) => {
    const company = await companyOf(req.actor.id);
    return { company: company && { id: company.id, name: company.name }, ...chat.status(company) };
  }));
  v1.put('/company/workspace', requireRole('supervisor'), act('set_workspace_chat', async (req) => {
    const url = req.body?.google_chat_webhook;
    if (url !== null && !isChatWebhook(url)) {
      throw new DomainError(400, 'invalid_input', 'Paste the incoming webhook URL from Google Chat (https://chat.googleapis.com/v1/spaces/…)');
    }
    const company = await companyOf(req.actor.id);
    if (!company) throw new DomainError(404, 'not_found', 'No company for this account');
    await store.update('companies', company.id, { google_chat_webhook: url });
    return { receipt: { action: url ? 'chat_connected' : 'chat_disconnected' }, ...chat.status({ ...company, google_chat_webhook: url }) };
  }));
  v1.post('/company/workspace/test', requireRole('supervisor'), h(async (req) => {
    const company = await companyOf(req.actor.id);
    const w = chat.webhookFor(company);
    if (!w) throw new DomainError(409, 'chat_not_connected', 'Connect a Google Chat space first');
    try { await chat.test(w.url, `✅ KamSathi is connected to this space. Urgent alerts from ${company?.name ?? 'the plant'} will appear here.`); }
    catch (e) { throw new DomainError(502, 'chat_error', e.message); }
    return { sent: true };
  }));

  // ---------- voice CRM: search, overview, lists, create, update, notes ----------
  const OPERATOR_TYPES = ['Case', 'Asset', 'incident'];
  const crmCall = async (req, op, ...args) => {
    try {
      return await crm.operate(await companyOf(req.actor.id), op, ...args);
    } catch (e) {
      if (e.code === 'crm_not_connected') throw new DomainError(409, 'crm_not_connected', e.message);
      throw new DomainError(502, 'crm_error', `The CRM did not accept the request: ${String(e.message ?? e).slice(0, 160)}`);
    }
  };
  const needConfirm = (req) => {
    if (req.body?.worker_confirmed !== true) throw new DomainError(409, 'confirmation_required', 'Read the change back and get an explicit yes before writing to the CRM.');
  };
  const checkWritable = (provider, type, fields) => {
    const allowed = WRITABLE[provider]?.[type];
    if (!allowed) throw new DomainError(403, 'forbidden', `${type} records cannot be changed by voice`);
    const bad = Object.keys(fields ?? {}).filter((f) => !allowed.includes(f));
    if (bad.length) throw new DomainError(403, 'forbidden', `Fields not allowed by voice: ${bad.join(', ')}`);
  };

  v1.get('/crm/search', act('crm_search', async (req) => {
    const q = String(req.query.q ?? '').trim();
    if (q.length < 2) throw new DomainError(400, 'invalid_input', 'Say what to look for');
    let types = req.query.types ? String(req.query.types).split(',') : undefined;
    if (req.actor.role === 'operator') types = (types ?? OPERATOR_TYPES).filter((t) => OPERATOR_TYPES.includes(t));
    const r = await crmCall(req, 'search', q, types);
    return { crm: r.label, results: r.result };
  }));
  v1.get('/crm/overview', requireRole('supervisor', 'technician'), act('crm_account_overview', async (req) => {
    const r = await crmCall(req, 'overview', String(req.query.account ?? ''));
    if (!r.result) throw new DomainError(404, 'not_found', `No customer or company called "${req.query.account}"`);
    return { crm: r.label, ...r.result };
  }));
  v1.get('/crm/list', act('crm_list', async (req) => {
    const kind = String(req.query.kind ?? '');
    if (req.actor.role === 'operator' && !['open_cases', 'machines'].includes(kind)) throw new DomainError(403, 'forbidden', 'This list is for supervisors');
    const r = await crmCall(req, 'list', kind);
    return { crm: r.label, kind, results: r.result };
  }));
  v1.post('/crm/records', act('crm_create_record', async (req) => {
    needConfirm(req);
    const { type, fields } = req.body ?? {};
    const company = await companyOf(req.actor.id);
    checkWritable(company?.crm_provider, type, fields);
    const r = await crmCall(req, 'create', type, { ...fields, ...(type === 'Case' ? { Origin: 'Voice' } : {}) });
    return { receipt: { action: 'crm_record_created', crm: r.label, type, id: r.result.id, number: r.result.number ?? null, worker_confirmed: true, status: 'created' } };
  }, { status: 201 }));
  v1.patch('/crm/records/:type/:id', requireRole('supervisor', 'technician'), act('crm_update_record', async (req) => {
    needConfirm(req);
    const company = await companyOf(req.actor.id);
    checkWritable(company?.crm_provider, req.params.type, req.body?.fields);
    const r = await crmCall(req, 'update', req.params.type, req.params.id, req.body.fields);
    return { receipt: { action: 'crm_record_updated', crm: r.label, type: req.params.type, id: req.params.id, changes: req.body.fields, worker_confirmed: true, status: 'updated' } };
  }));
  v1.post('/crm/notes', act('crm_add_note', async (req) => {
    needConfirm(req);
    const { target, text } = req.body ?? {};
    if (!target?.id || !String(text ?? '').trim()) throw new DomainError(400, 'invalid_input', 'A record and the note text are required');
    if (req.actor.role === 'operator' && !OPERATOR_TYPES.includes(target.type)) throw new DomainError(403, 'forbidden', 'Workers can add notes to cases and machines only');
    const r = await crmCall(req, 'note', target, `${String(text).slice(0, 2000)}\n(by ${req.actor.name} via KamSathi voice)`);
    return { receipt: { action: 'crm_note_added', crm: r.label, on: target.type, id: r.result.id, worker_confirmed: true, status: 'saved' } };
  }, { status: 201 }));

  v1.post('/reassignments', act('request_machine_reassignment', (req) => domain.requestReassignment(req.actor.id, {
    ...req.body,
    from_machine_id: req.body?.from_machine_id?.toUpperCase(),
    to_machine_id: req.body?.to_machine_id?.toUpperCase(),
  }), { status: 201 }));
  v1.get('/reassignments', h((req) => domain.listReassignments(req.actor, req.query.status)));
  v1.post('/reassignments/:id/decision', requireRole('supervisor'), act('decide_reassignment', (req) =>
    domain.decideReassignment(req.actor, req.params.id.toUpperCase(), req.body?.approve === true, req.body?.reason)));

  v1.post('/escalations', act('notify_supervisor', (req) => domain.notifySupervisor(req.actor.id, req.body ?? {}), { status: 201 }));
  v1.get('/notifications', h((req) => domain.listNotifications(req.actor)));

  v1.get('/policies', (_req, res) => res.json(policies.documents));
  v1.get('/policies/search', act('search_workplace_policy', async (req) => {
    await knowledgeReady;
    const company = (await companyOf(req.actor.id))?.id ?? null;
    const results = await policies.searchHybrid(String(req.query.q ?? ''), { site: req.actor.site_id, company, limit: Math.min(Number(req.query.limit ?? 4), 8) });
    return { query: req.query.q, found: results.length > 0, results };
  }));

  // ---------- HR, complaints and company knowledge ----------
  const supervisorOnly = requireRole('supervisor');
  v1.get('/workplace/options', (_req, res) => res.json(workplace.options));
  v1.get('/me/hr', h((req) => workplace.myHr(req.actor.id)));
  v1.post('/hr/leave', act('apply_leave', (req) => workplace.applyLeave(req.actor.id, { ...req.body, language: req.language }), { status: 201 }));
  v1.post('/hr/requests', act('raise_hr_request', (req) => workplace.raiseHrRequest(req.actor.id, { ...req.body, language: req.language }), { status: 201 }));
  v1.get('/hr/requests', h((req) => workplace.listHr(req.actor, { status: req.query.status })));
  v1.post('/hr/requests/:id/decision', supervisorOnly, act('decide_hr_request', (req) => workplace.decideHr(req.actor, req.params.id.toUpperCase(), { approve: req.body?.approve === true, note: req.body?.note })));
  v1.post('/complaints', act('file_complaint', (req) => workplace.fileComplaint(req.actor.id, { ...req.body, language: req.language }), { status: 201 }));
  v1.get('/complaints', h((req) => workplace.listComplaints(req.actor)));
  v1.patch('/complaints/:id', supervisorOnly, act('update_complaint', (req) => workplace.updateComplaint(req.actor, req.params.id.toUpperCase(), req.body ?? {})));
  v1.get('/knowledge', requireRole('supervisor', 'technician'), h((req) => workplace.listKnowledge(req.actor)));
  v1.post('/knowledge', supervisorOnly, act('add_knowledge', (req) => workplace.addKnowledge(req.actor, req.body), { status: 201 }));
  v1.delete('/knowledge/:id', supervisorOnly, act('remove_knowledge', (req) => workplace.deleteKnowledge(req.actor, req.params.id)));
  v1.get('/company/profile', h((req) => workplace.getProfile(req.actor)));
  v1.put('/company/profile', supervisorOnly, act('update_company_profile', (req) => workplace.setProfile(req.actor, req.body ?? {})));

  // Session lifecycle events from the agent (session start, language switch, end) for metrics.
  v1.post('/sessions/events', async (req, res, next) => {
    try {
      if (req.via !== 'agent') return res.status(403).json({ error: 'forbidden' });
      const { type, data } = req.body ?? {};
      if (!['session_started', 'session_ended', 'language_switched', 'emergency_detected'].includes(type)) {
        return res.status(400).json({ error: 'invalid_input', message: 'unknown event type' });
      }
      await audit(req, type, data ?? null, 'success', null, 0);
      res.status(202).json({ ok: true });
    } catch (e) { next(e); }
  });

  const recentAudit = (limit = 2000) => store.query('audit', [], { orderBy: ['at', 'desc'], limit });

  v1.get('/audit', requireRole('supervisor'), h(async (req) => {
    const limit = Math.min(Number(req.query.limit ?? 100), 500);
    const rows = req.query.session_id
      ? await store.query('audit', [['session_id', '==', String(req.query.session_id)]], { orderBy: ['at', 'desc'], limit })
      : await recentAudit(limit);
    return rows;
  }));
  v1.get('/audit/mine', h(async (req) => (await store.query('audit', [['worker_id', '==', req.actor.id]], { orderBy: ['at', 'desc'], limit: 80 }))
    .filter((r) => !['session_started', 'session_ended'].includes(r.action)).slice(0, 50)));

  v1.get('/metrics', requireRole('supervisor'), h(async () => {
    const [audit, tickets] = await Promise.all([recentAudit(), store.query('tickets')]);
    const count = (rows, f) => rows.filter(f).length;
    const groupBy = (rows, key, name) => Object.entries(rows.reduce((m, r) => { const k = key(r); m[k] = (m[k] ?? 0) + 1; return m; }, {}))
      .map(([k, n]) => ({ [name]: k, n }));
    const starts = new Map(audit.filter((a) => a.action === 'session_started' && a.session_id).map((a) => [a.session_id, a.at]));
    const durations = audit.filter((a) => a.action === 'create_maintenance_ticket' && a.outcome === 'success' && starts.has(a.session_id))
      .map((a) => (Date.parse(a.at) - Date.parse(starts.get(a.session_id))) / 1000).filter((s) => s >= 0);
    return {
      sessions: starts.size,
      actions_completed: count(audit, (a) => a.outcome === 'success' && ACTIONS.includes(a.action)),
      actions_attempted: count(audit, (a) => ACTIONS.includes(a.action)),
      unconfirmed_actions_blocked: count(audit, (a) => a.outcome === 'needs_confirmation'),
      avg_seconds_to_ticket: durations.length ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length) : null,
      tickets_by_status: groupBy(tickets, (t) => t.status, 'status'),
      recurring_tickets: count(tickets, (t) => t.recurring),
      voice_tickets_by_language: groupBy(tickets, (t) => t.language ?? 'unknown', 'language'),
      tool_calls_by_outcome: groupBy(audit.filter((a) => !['session_started', 'session_ended', 'language_switched'].includes(a.action)), (a) => a.outcome, 'outcome'),
    };
  }));

  // Server-sent events for live dashboard / app updates.
  v1.get('/events', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    const isSupervisor = req.actor.role !== 'operator';
    const send = (type) => (data) => {
      if (!isSupervisor && data.worker_id !== req.actor.id && data.to_worker_id !== req.actor.id) return;
      res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    const handlers = Object.fromEntries(['ticket', 'reassignment', 'notification', 'audit', 'hr', 'complaint', 'knowledge'].map((t) => [t, send(t)]));
    for (const [t, fn] of Object.entries(handlers)) events.on(t, fn);
    const ping = setInterval(() => res.write(': ping\n\n'), 20_000);
    req.on('close', () => {
      clearInterval(ping);
      for (const [t, fn] of Object.entries(handlers)) events.off(t, fn);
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

  return { app, domain, policies, events, workplace };
}
