import { config } from './config.js';
import { randomUUID } from 'node:crypto';

export class DomainError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const AVATARS = ['male', 'female'];
/** Every language KamSathi speaks: Indian languages first, then the other languages Gemini Live supports. */
export const SUPPORTED_LANGS = ['hi', 'en', 'hinglish', 'mr', 'gu', 'bn', 'ta', 'te', 'kn', 'ml', 'pa', 'or', 'ur',
  'as', 'brx', 'doi', 'ks', 'kok', 'mai', 'mni', 'ne', 'sa', 'sat', 'sd',
  'ar', 'de', 'es', 'fr', 'id', 'it', 'ja', 'ko', 'nl', 'pl', 'pt', 'ru', 'th', 'tr', 'vi', 'zh'];
const nowIso = () => new Date().toISOString();
const DEVANAGARI_DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
const NUMBER_WORDS = {
  one: '1', two: '2', three: '3', four: '4', five: '5',
  ek: '1', do: '2', teen: '3', char: '4', chaar: '4', paanch: '5',
  'एक': '1', 'दो': '2', 'तीन': '3', 'चार': '4', 'पांच': '5', 'पाँच': '5',
};

export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d])
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, ' ')
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((t) => NUMBER_WORDS[t] ?? t)
    .join(' ');
}

// ---------- documents -> API shapes ----------
export const shape = {
  worker: (w) => w && ({
    id: w.id, name: w.name, role: w.role, site_id: w.site_id, department: w.department,
    shift_id: w.shift_id, preferred_language: w.preferred_language, spoken_languages: w.spoken_languages ?? [w.preferred_language], skills: w.skills ?? [],
    supervisor_id: w.supervisor_id ?? null, status: w.status ?? 'active', email: w.email ?? null,
    avatar: AVATARS.includes(w.avatar) ? w.avatar : null,
  }),
  machine: (m) => m && ({
    id: m.id, name: m.name, line: m.line, department: m.department, skill_group: m.skill_group,
    status: m.status, assigned_worker_id: m.assigned_worker_id ?? null, production_critical: !!m.production_critical,
  }),
  ticket: (t) => t && ({
    id: t.id, worker_id: t.worker_id, machine_id: t.machine_id, description: t.description, symptom: t.symptom ?? null,
    still_down: !!t.still_down, safety_hazard: !!t.safety_hazard, priority: t.priority, status: t.status,
    assigned_team: t.assigned_team, assignee_id: t.assignee_id ?? null, recurring: !!t.recurring,
    linked_ticket_ids: t.linked_ticket_ids ?? [], language: t.language ?? null, source: t.source ?? 'voice',
    report_count: t.report_count ?? 1, last_reported_at: t.last_reported_at ?? null,
    created_at: t.created_at, updated_at: t.updated_at,
  }),
  reassignment: (r) => r && ({
    id: r.id, worker_id: r.worker_id, from_machine_id: r.from_machine_id, to_machine_id: r.to_machine_id ?? null,
    reason: r.reason, status: r.status, policy_ref: r.policy_ref, decision_reason: r.decision_reason ?? null,
    decided_by: r.decided_by ?? null, created_at: r.created_at, decided_at: r.decided_at ?? null,
  }),
};

const byDate = (field, dir = 'desc') => (a, b) => (a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0) * (dir === 'desc' ? -1 : 1);
const OPEN = (t) => !['resolved', 'closed'].includes(t.status);

export function createDomain(store, events) {
  const worker = (id) => store.get('workers', id);
  const machine = (id) => store.get('machines', id);

  async function getWorker(id) {
    const w = await worker(id);
    if (!w) throw new DomainError(404, 'worker_not_found', `Worker ${id} not found`);
    return w;
  }

  async function getMachine(id) {
    const m = await machine(id);
    if (!m) throw new DomainError(404, 'machine_not_found', `Machine ${id} not found`);
    return m;
  }

  const machinesBySite = (siteId) => store.query('machines', [['site_id', '==', siteId]]);
  const machinesByWorker = (workerId) => store.query('machines', [['assigned_worker_id', '==', workerId]]);
  const ticketsByMachine = (machineId) => store.query('tickets', [['machine_id', '==', machineId]]);
  const ticketsByWorker = (workerId) => store.query('tickets', [['worker_id', '==', workerId]]);
  const openTicketForMachine = async (machineId) => (await ticketsByMachine(machineId)).filter(OPEN).sort(byDate('created_at'))[0] ?? null;

  async function resolveMachine(siteId, query) {
    const needle = normalize(query);
    if (!needle) return [];
    const nTokens = new Set(needle.split(' '));
    const results = [];
    for (const m of await machinesBySite(siteId)) {
      const names = [m.id, m.name, ...(m.aliases ?? [])].map(normalize);
      let best = 0;
      for (const name of names) {
        if (name === needle) { best = 1; break; }
        const toks = name.split(' ');
        const digitsName = toks.filter((t) => /^\d+$/.test(t));
        const digitsQ = [...nTokens].filter((t) => /^\d+$/.test(t));
        // A number mismatch ("line 2" vs "line 3") disqualifies the candidate.
        if (digitsName.length && digitsQ.length && !digitsName.some((d) => digitsQ.includes(d))) continue;
        const overlap = toks.filter((t) => nTokens.has(t)).length / toks.length;
        if (needle.includes(name) || name.includes(needle)) best = Math.max(best, 0.9);
        best = Math.max(best, overlap * 0.85);
      }
      if (best >= 0.5) results.push({ machine: shape.machine(m), confidence: Number(best.toFixed(2)) });
    }
    return results.sort((a, b) => b.confidence - a.confidence).slice(0, 3);
  }

  async function machineStatus(machineId) {
    const m = await getMachine(machineId);
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const weekAgo = new Date(Date.now() - config.recurringWindowDays * 86400_000).toISOString();
    const ev = (await store.query('machine_events', [['machine_id', '==', machineId]]))
      .filter((e) => e.at >= weekAgo).sort(byDate('at')).map(({ type, note, at }) => ({ type, note, at }));
    const stops = ev.filter((e) => e.type === 'stop');
    return {
      machine: shape.machine(m),
      stops_today: stops.filter((e) => e.at >= startOfDay.toISOString()).length,
      stops_last_7_days: stops.length,
      recent_events: ev.slice(0, 6),
      open_ticket: shape.ticket(await openTicketForMachine(machineId)),
    };
  }

  async function previousIncidents(machineId, days = config.recurringWindowDays) {
    await getMachine(machineId);
    const since = new Date(Date.now() - days * 86400_000).toISOString();
    return (await ticketsByMachine(machineId)).filter((t) => t.created_at >= since).sort(byDate('created_at'))
      .map((t) => ({ ...shape.ticket(t), resolution_note: t.history?.at(-1)?.note ?? null }));
  }

  async function workerContext(workerId) {
    const w = await getWorker(workerId);
    const [site, shift, supervisor, machines, tickets] = await Promise.all([
      store.get('sites', w.site_id), store.get('shifts', w.shift_id),
      w.supervisor_id ? worker(w.supervisor_id) : null, machinesByWorker(w.id), ticketsByWorker(w.id),
    ]);
    return {
      worker: shape.worker(w),
      site: site && { id: site.id, name: site.name, city: site.city },
      shift: shift && { id: shift.id, name: shift.name, starts_at: shift.starts_at, ends_at: shift.ends_at },
      supervisor: supervisor ? { id: supervisor.id, name: supervisor.name } : null,
      assigned_machines: machines.map(shape.machine),
      open_tickets: tickets.filter(OPEN).sort(byDate('created_at')).map(shape.ticket),
    };
  }

  function computePriority({ safety_hazard, still_down, recurring, production_critical }) {
    if (safety_hazard) return 'critical';
    if (still_down && (recurring || production_critical)) return 'high';
    if (still_down || recurring) return 'medium';
    return 'low';
  }

  async function notify({ to, from, severity, message, ref_id }) {
    const n = { to_worker_id: to, from_worker_id: from ?? null, severity, message, ref_id: ref_id ?? null, read: false, created_at: nowIso() };
    const id = await store.add('notifications', n);
    events.emit('notification', { id, ...n });
    return { id, ...n };
  }

  const event = (status, note, actor_id) => ({ status, note: note ?? null, actor_id: actor_id ?? null, at: nowIso() });

  async function createTicket(workerId, input) {
    const w = await getWorker(workerId);
    if (input.worker_confirmed !== true) {
      throw new DomainError(409, 'confirmation_required', 'Read the ticket details back to the worker and get an explicit yes before submitting.');
    }
    const m = await getMachine(input.machine_id);
    if (m.site_id !== w.site_id) throw new DomainError(403, 'forbidden', 'Machine belongs to a different site');
    if (!input.description || String(input.description).trim().length < 3) {
      throw new DomainError(400, 'invalid_input', 'description is required');
    }

    const existingOpen = await openTicketForMachine(m.id);
    // Same machine, same problem: update the record people are already working on instead of opening a duplicate.
    // The worker can still say it is a different problem (new_issue), which opens a separate ticket.
    if (input.new_issue !== true) {
      if (existingOpen) return followUpTicket(existingOpen, w, m, input, 'reported_again');
      const windowMs = config.duplicateWindowHours * 3600_000;
      const justClosed = (await ticketsByMachine(m.id))
        .filter((t) => !OPEN(t) && Date.now() - Date.parse(t.updated_at ?? t.created_at) < windowMs)
        .sort(byDate('updated_at'))[0];
      if (justClosed) return followUpTicket(justClosed, w, m, input, 'reopened');
    }
    const prior = (await previousIncidents(m.id)).filter((t) => !existingOpen || t.id !== existingOpen.id);
    const status = await machineStatus(m.id);
    // Recurrence is decided from records, not from what the model heard.
    const recurring = prior.length > 0 || status.stops_today >= 2;
    const linked = prior.map((t) => t.id);
    if (existingOpen) linked.unshift(existingOpen.id);

    const still_down = input.still_down !== false;
    const safety_hazard = input.safety_hazard === true;
    const priority = computePriority({ safety_hazard, still_down, recurring, production_critical: !!m.production_critical });
    const seq = await store.nextNumber('tickets', 1001);
    const id = `MT-${seq}`;
    const ts = nowIso();
    const team = `Maintenance - ${m.department}`;
    const assignee = (await store.query('workers', [['role', '==', 'technician']])).find((t) => t.site_id === w.site_id && (t.status ?? 'active') === 'active');
    const history = [event('open', 'Reported by voice', w.id)];
    if (assignee) history.push(event('assigned', `Auto-assigned to ${assignee.name}`, 'system'));

    await store.set('tickets', id, {
      seq, worker_id: w.id, machine_id: m.id, site_id: w.site_id, description: String(input.description).slice(0, 1000),
      symptom: input.symptom ?? null, still_down, safety_hazard, priority, status: assignee ? 'assigned' : 'open',
      assigned_team: team, assignee_id: assignee?.id ?? null, recurring, linked_ticket_ids: linked,
      language: input.language ?? null, source: 'voice', created_at: ts, updated_at: ts, history,
    });
    if (still_down) {
      await store.update('machines', m.id, { status: 'down' });
      await store.add('machine_events', { machine_id: m.id, type: 'stop', note: `Reported in ${id}`, at: ts });
    }

    const notified = [];
    if (w.supervisor_id && (priority === 'high' || priority === 'critical')) {
      const msg = `${recurring ? 'Recurring breakdown' : 'Breakdown'} on ${m.name} reported by ${w.name} (${id}, ${priority}).`;
      notified.push(await notify({ to: w.supervisor_id, from: w.id, severity: priority === 'critical' ? 'emergency' : 'high', message: msg, ref_id: id }));
    }
    if (assignee) notified.push(await notify({ to: assignee.id, from: w.id, severity: 'info', message: `New ticket ${id} on ${m.name}`, ref_id: id }));

    const ticket = shape.ticket({ id, ...(await store.get('tickets', id)) });
    events.emit('ticket', ticket);
    return {
      ticket,
      receipt: {
        action: 'maintenance_ticket_created', ticket_id: id, worker_confirmed: true, machine: m.name, priority, recurring,
        linked_previous_incident: linked.length > 0, linked_ticket_ids: linked, assigned_team: team,
        assignee: assignee?.name ?? null, supervisor_notified: notified.some((n) => n.to_worker_id === w.supervisor_id),
        status: ticket.status,
      },
    };
  }

  const PRIORITY_ORDER = ['low', 'medium', 'high', 'critical'];
  const raise = (p, cap = 'high') => {
    const i = PRIORITY_ORDER.indexOf(p); const c = PRIORITY_ORDER.indexOf(cap);
    return i >= c ? p : PRIORITY_ORDER[Math.min(i + 1, c)];
  };

  /**
   * A repeat report of a fault that is already open (or was closed less than a day ago): add it to that ticket,
   * count it, raise the priority one step (up to high; critical only for safety), reopen it if it was closed,
   * and remind the supervisor and technician. No duplicate ticket is created.
   */
  async function followUpTicket(t, w, m, input, kind) {
    const ts = nowIso();
    const report_count = (t.report_count ?? 1) + 1;
    const priority = input.safety_hazard === true ? 'critical' : raise(t.priority);
    const reopened = kind === 'reopened';
    const note = `${reopened ? 'Reopened: fault is back' : `Reported again (${report_count} reports)`} by ${w.name}: ${String(input.description).slice(0, 300)}`;
    const status = reopened ? (t.assignee_id ? 'assigned' : 'open') : t.status;
    const history = [...(t.history ?? []), event(reopened ? 'reopened' : 'reported_again', note, w.id)];
    if (reopened) history.push(event(status, 'Back in the queue', 'system'));
    await store.update('tickets', t.id, {
      report_count, priority, status, recurring: true, updated_at: ts, last_reported_at: ts, history,
      ...(input.safety_hazard === true ? { safety_hazard: true } : {}), ...(input.still_down !== false ? { still_down: true } : {}),
    });
    if (input.still_down !== false) await store.update('machines', m.id, { status: 'down' });

    const notified = [];
    const msg = `${reopened ? 'Fix did not hold' : 'Reminder'}: ${m.name} ${reopened ? 'is down again' : 'reported again'} by ${w.name} (${t.id}, ${report_count} reports, ${priority}).`;
    if (w.supervisor_id) notified.push(await notify({ to: w.supervisor_id, from: w.id, severity: priority === 'critical' ? 'emergency' : 'high', message: msg, ref_id: t.id }));
    if (t.assignee_id) notified.push(await notify({ to: t.assignee_id, from: w.id, severity: 'high', message: msg, ref_id: t.id }));

    const ticket = shape.ticket({ id: t.id, ...(await store.get('tickets', t.id)) });
    events.emit('ticket', ticket);
    const assignee = t.assignee_id ? await store.get('workers', t.assignee_id) : null;
    return {
      ticket,
      receipt: {
        action: reopened ? 'maintenance_ticket_reopened' : 'maintenance_ticket_followed_up', ticket_id: t.id, worker_confirmed: true,
        duplicate_of_existing: true, report_count, machine: m.name, priority, recurring: true, assigned_team: t.assigned_team,
        assignee: assignee?.name ?? null, supervisor_notified: notified.some((n) => n.to_worker_id === w.supervisor_id), status,
        opened_at: t.created_at,
      },
    };
  }

  async function getTicket(requester, ticketId) {
    const t = await store.get('tickets', String(ticketId).toUpperCase());
    if (!t) throw new DomainError(404, 'ticket_not_found', `Ticket ${ticketId} not found`);
    if (requester.role === 'operator' && t.worker_id !== requester.id) {
      throw new DomainError(403, 'forbidden', 'Workers can only view their own tickets');
    }
    const [assignee, m] = await Promise.all([t.assignee_id ? worker(t.assignee_id) : null, machine(t.machine_id)]);
    return { ...shape.ticket(t), machine_name: m?.name, assignee_name: assignee?.name ?? null, history: t.history ?? [] };
  }

  async function listTickets(requester, { workerId, status, limit = 50 } = {}) {
    const rows = requester.role === 'operator' ? await ticketsByWorker(requester.id)
      : workerId ? await ticketsByWorker(workerId)
        : await store.query('tickets', [], { orderBy: ['created_at', 'desc'], limit });
    return rows.sort(byDate('created_at')).slice(0, limit).map(shape.ticket).filter((t) => !status || t.status === status);
  }

  /** Records a status change (from a supervisor, technician or the CRM). */
  async function applyTicketStatus(ticketId, status, note, actorId) {
    const t = await store.get('tickets', ticketId);
    if (!t) throw new DomainError(404, 'ticket_not_found', `Ticket ${ticketId} not found`);
    const ts = nowIso();
    await store.update('tickets', ticketId, { status, updated_at: ts, history: [...(t.history ?? []), event(status, note, actorId)] });
    if (status === 'resolved' || status === 'closed') {
      const m = await machine(t.machine_id);
      if (m && ['down', 'maintenance'].includes(m.status)) await store.update('machines', m.id, { status: 'running' });
    }
    return t;
  }

  async function updateTicketStatus(actor, ticketId, status, note) {
    if (!['supervisor', 'technician'].includes(actor.role)) throw new DomainError(403, 'forbidden', 'Only supervisors and technicians can update tickets');
    const allowed = ['open', 'assigned', 'in_progress', 'resolved', 'closed'];
    if (!allowed.includes(status)) throw new DomainError(400, 'invalid_input', `status must be one of ${allowed.join(', ')}`);
    const t = await applyTicketStatus(ticketId, status, note, actor.id);
    await notify({ to: t.worker_id, from: actor.id, severity: 'info', message: `${ticketId} is now ${status.replace('_', ' ')}${note ? `: ${note}` : ''}`, ref_id: ticketId });
    const updated = await getTicket(actor, ticketId);
    events.emit('ticket', updated);
    return updated;
  }

  /**
   * POL-REASSIGN-01: auto-approve when the worker's machine is down with an open ticket,
   * the target is idle/unstaffed, in the worker's skill group and the same site. Otherwise
   * the request goes to the supervisor.
   */
  async function requestReassignment(workerId, input) {
    const w = await getWorker(workerId);
    if (input.worker_confirmed !== true) {
      throw new DomainError(409, 'confirmation_required', 'Confirm the reassignment with the worker before submitting.');
    }
    const fromId = input.from_machine_id ?? (await machinesByWorker(w.id))[0]?.id;
    if (!fromId) throw new DomainError(400, 'invalid_input', 'Worker has no assigned machine; from_machine_id is required');
    const from = await getMachine(fromId);
    if (from.assigned_worker_id !== w.id) throw new DomainError(403, 'forbidden', 'Worker is not assigned to the source machine');

    const skills = w.skills ?? [];
    const free = (m) => !m.assigned_worker_id && ['idle', 'running'].includes(m.status);
    // Best target: same line first, then an idle machine that needs an operator, then by id.
    const rank = (m) => [m.line === from.line ? 0 : 1, m.status === 'idle' ? 0 : 1, m.id];
    const candidates = (await machinesBySite(w.site_id))
      .filter((m) => m.id !== from.id && free(m) && skills.includes(m.skill_group))
      .sort((a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : 1); });
    const target = input.to_machine_id ? await getMachine(input.to_machine_id) : candidates[0];
    const openTicket = await openTicketForMachine(from.id);

    const checks = {
      source_machine_down_with_ticket: !!openTicket && from.status !== 'running',
      target_available: !!target && free(target),
      skill_match: !!target && skills.includes(target.skill_group),
      same_site: !!target && target.site_id === w.site_id,
    };
    const autoApprove = Object.values(checks).every(Boolean);
    const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);

    const seq = await store.nextNumber('reassignments', 2001);
    const id = `RA-${seq}`;
    const ts = nowIso();
    const status = autoApprove ? 'approved' : 'pending_supervisor';
    await store.set('reassignments', id, {
      seq, worker_id: w.id, site_id: w.site_id, from_machine_id: from.id, to_machine_id: target?.id ?? null,
      reason: String(input.reason ?? 'Machine down').slice(0, 500), status, policy_ref: 'POL-REASSIGN-01',
      decision_reason: autoApprove ? 'Auto-approved: all policy conditions met' : `Needs supervisor: ${failed.join(', ')}`,
      decided_by: autoApprove ? 'policy' : null, created_at: ts, decided_at: autoApprove ? ts : null,
    });
    if (autoApprove) {
      await store.update('machines', from.id, { assigned_worker_id: null });
      await store.update('machines', target.id, { assigned_worker_id: w.id, status: 'running' });
    }
    if (w.supervisor_id) {
      await notify({
        to: w.supervisor_id, from: w.id, severity: autoApprove ? 'info' : 'high', ref_id: id,
        message: autoApprove
          ? `${w.name} moved from ${from.name} to ${target.name} (${id}, auto-approved by policy).`
          : `${w.name} requests move from ${from.name}${target ? ` to ${target.name}` : ''} (${id}). Approval needed.`,
      });
    }
    const r = shape.reassignment({ id, ...(await store.get('reassignments', id)) });
    events.emit('reassignment', r);
    return {
      reassignment: r,
      policy_checks: checks,
      receipt: {
        action: autoApprove ? 'reassignment_approved' : 'reassignment_pending_supervisor', request_id: id, worker_confirmed: true,
        from_machine: from.name, to_machine: target?.name ?? null, status, policy_ref: 'POL-REASSIGN-01',
        awaiting: autoApprove ? null : 'supervisor_approval',
      },
    };
  }

  async function decideReassignment(actor, id, approve, reason) {
    if (actor.role !== 'supervisor') throw new DomainError(403, 'forbidden', 'Only supervisors can decide reassignments');
    const r = await store.get('reassignments', id);
    if (!r) throw new DomainError(404, 'not_found', `Reassignment ${id} not found`);
    if (r.status !== 'pending_supervisor') throw new DomainError(409, 'already_decided', `Reassignment ${id} is ${r.status}`);
    const ts = nowIso();
    await store.update('reassignments', id, { status: approve ? 'approved' : 'rejected', decided_by: actor.id, decision_reason: reason ?? null, decided_at: ts });
    if (approve && r.to_machine_id) {
      await store.update('machines', r.from_machine_id, { assigned_worker_id: null });
      await store.update('machines', r.to_machine_id, { assigned_worker_id: r.worker_id, status: 'running' });
    }
    await notify({ to: r.worker_id, from: actor.id, severity: 'info', ref_id: id, message: `Reassignment ${id} ${approve ? 'approved' : 'rejected'}${reason ? `: ${reason}` : ''}` });
    const updated = shape.reassignment({ id, ...(await store.get('reassignments', id)) });
    events.emit('reassignment', updated);
    return updated;
  }

  async function listReassignments(requester, status) {
    const rows = requester.role === 'operator'
      ? await store.query('reassignments', [['worker_id', '==', requester.id]])
      : await store.query('reassignments', [], { orderBy: ['created_at', 'desc'], limit: 100 });
    return rows.sort(byDate('created_at')).map(shape.reassignment).filter((r) => !status || r.status === status);
  }

  async function notifySupervisor(workerId, { message, severity = 'high', ref_id, worker_confirmed }) {
    const w = await getWorker(workerId);
    if (!w.supervisor_id) throw new DomainError(400, 'no_supervisor', 'Worker has no supervisor on record');
    if (severity !== 'emergency' && worker_confirmed !== true) {
      throw new DomainError(409, 'confirmation_required', 'Confirm with the worker before escalating to the supervisor.');
    }
    const sup = await worker(w.supervisor_id);
    const n = await notify({ to: sup.id, from: w.id, severity, message: `${w.name}: ${String(message).slice(0, 500)}`, ref_id });
    return { notification: n, receipt: { action: 'supervisor_notified', notification_id: n.id, supervisor: sup.name, severity, status: 'delivered' } };
  }

  async function listNotifications(requester) {
    return (await store.query('notifications', [['to_worker_id', '==', requester.id]])).sort(byDate('created_at')).slice(0, 50);
  }

  // ---------- self-signup ----------
  const LANGS = SUPPORTED_LANGS;

  async function signupOptions() {
    const [sites, shifts, workers, companies] = await Promise.all([store.query('sites'), store.query('shifts'), store.query('workers', [['status', '==', 'active']]), store.query('companies')]);
    const companyById = new Map(companies.map((c) => [c.id, c.name]));
    return {
      sites: sites.sort((a, b) => (a.id < b.id ? -1 : 1)).map(({ id, name, city, company_id }) => ({
        id, name, city, company_name: companyById.get(company_id) ?? 'Company',
        supervisors: workers.filter((w) => w.role === 'supervisor' && w.site_id === id)
          .map(({ id: supervisorId, name: supervisorName }) => ({ id: supervisorId, name: supervisorName })),
      })),
      shifts: shifts.sort((a, b) => (a.id < b.id ? -1 : 1)).map(({ id, name, starts_at, ends_at }) => ({ id, name, starts_at, ends_at })),
      departments: [...new Set(workers.map((w) => w.department))].sort(),
    };
  }

  async function createSupervisorCompany(identity, input) {
    const bad = (message) => { throw new DomainError(400, 'invalid_input', message); };
    const companyName = String(input.company_name ?? '').trim().replace(/\s+/g, ' ');
    const siteName = String(input.site_name ?? '').trim().replace(/\s+/g, ' ');
    const city = String(input.city ?? '').trim().replace(/\s+/g, ' ');
    if (companyName.length < 2 || companyName.length > 80) bad('Company name should be 2-80 characters');
    if (siteName.length < 2 || siteName.length > 80) bad('Plant name should be 2-80 characters');
    if (city.length < 2 || city.length > 80) bad('City should be 2-80 characters');
    if (!identity?.uid || !identity.email) throw new DomainError(400, 'invalid_identity', 'A Google account with an email is required');
    const existing = (await store.query('companies')).some((c) => c.name.trim().toLowerCase() === companyName.toLowerCase());
    if (existing) throw new DomainError(409, 'company_exists', 'A company with this name already exists; ask its supervisor for access');
    const suffix = randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
    const companyId = `COMP-${suffix}`;
    const siteId = `SITE-${suffix}`;
    const supervisorId = `S-${suffix}`;
    const name = String(identity.name ?? identity.displayName ?? identity.email.split('@')[0]).trim();
    await store.set('companies', companyId, { name: companyName, crm_provider: 'none', created_by: identity.uid, created_at: nowIso() });
    await store.set('sites', siteId, { name: siteName, city, company_id: companyId });
    for (const [id, name, starts_at, ends_at] of [['A', 'Shift A (Morning)', '06:00', '14:00'], ['B', 'Shift B (Afternoon)', '14:00', '22:00'], ['C', 'Shift C (Night)', '22:00', '06:00']]) {
      if (!(await store.get('shifts', id))) await store.set('shifts', id, { name, starts_at, ends_at });
    }
    await store.set('workers', supervisorId, {
      name, role: 'supervisor', site_id: siteId, department: 'Administration', shift_id: 'A', preferred_language: 'en',
      spoken_languages: ['en'], skills: [], supervisor_id: null, status: 'active', email: identity.email,
      firebase_uid: identity.uid, pin_hash: null, phone: null, avatar: null, created_at: nowIso(),
    });
    return shape.worker(await store.get('workers', supervisorId));
  }

  async function signup(input, identity = null, hashPin = (p) => p) {
    const id = String(input.worker_id ?? '').trim().toUpperCase();
    const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
    const phone = String(input.phone ?? '').replace(/[\s-]/g, '');
    const department = String(input.department ?? '').trim();
    const pin = String(input.pin ?? '');
    const lang = input.preferred_language ?? 'hi';
    const spokenLanguages = input.spoken_languages ?? [lang];
    const bad = (m) => { throw new DomainError(400, 'invalid_input', m); };
    if (!/^[A-Z0-9][A-Z0-9-]{2,15}$/.test(id)) bad('Worker ID should be 3-16 letters, digits or dashes');
    if (name.length < 2 || name.length > 60) bad('Name should be 2-60 characters');
    if (!/^\+?\d{10,13}$/.test(phone)) bad('Phone number should be 10-13 digits');
    if (!identity && !/^\d{4,6}$/.test(pin)) bad('PIN should be 4-6 digits');
    if (!department || department.length > 40) bad('Department is required');
    if (!LANGS.includes(lang)) bad('Unknown language');
    if (!Array.isArray(spokenLanguages) || spokenLanguages.length === 0 || spokenLanguages.some((l) => !LANGS.includes(l))) bad('Choose at least one supported spoken language');
    if (!spokenLanguages.includes(lang)) bad('The preferred language must be one of the spoken languages');
    const siteId = String(input.site_id ?? '');
    if (!(await store.get('sites', siteId))) bad('Unknown site');
    if (!(await store.get('shifts', String(input.shift_id ?? '')))) bad('Unknown shift');
    if (await worker(id)) throw new DomainError(409, 'worker_exists', `Worker ID ${id} is already registered`);
    const supervisors = (await store.query('workers', [['role', '==', 'supervisor']]))
      .filter((s) => s.site_id === siteId && s.status === 'active');
    const supervisorId = String(input.supervisor_id ?? '');
    if (supervisors.length === 0) throw new DomainError(409, 'no_supervisor', 'This plant has no active supervisor yet');
    if (supervisorId && !supervisors.some((s) => s.id === supervisorId)) bad('Choose a supervisor at this plant');
    if (!supervisorId && supervisors.length > 1) bad('Choose the supervisor who should review your request');
    const assignedSupervisor = supervisorId || supervisors[0].id;

    await store.set('workers', id, {
      name, role: 'operator', site_id: siteId, department, shift_id: input.shift_id, preferred_language: lang,
      spoken_languages: [...new Set(spokenLanguages)],
      skills: [], supervisor_id: assignedSupervisor, status: 'pending', phone, created_at: nowIso(), avatar: AVATARS.includes(input.avatar) ? input.avatar : null,
      // With Firebase sign-in no PIN is stored at all.
      pin_hash: identity ? null : hashPin(pin), email: identity?.email ?? null, firebase_uid: identity?.uid ?? null,
    });
    await notify({ to: assignedSupervisor, from: id, severity: 'info', message: `New signup waiting for approval: ${name} (${id}), ${department}`, ref_id: id });
    return { worker_id: id, status: 'pending', supervisor_id: assignedSupervisor };
  }

  async function listSignups(requester) {
    return (await store.query('workers', [['status', '==', 'pending']])).filter((w) => w.site_id === requester.site_id && (!w.supervisor_id || w.supervisor_id === requester.id))
      .sort(byDate('created_at', 'asc'))
      .map(({ id, name, phone, department, shift_id, preferred_language, spoken_languages, created_at, email }) => ({ id, name, phone, department, shift_id, preferred_language, spoken_languages: spoken_languages ?? [preferred_language], created_at, email: email ?? null }));
  }

  async function decideSignup(requester, id, approve) {
    const w = await getWorker(id);
    if (w.site_id !== requester.site_id) throw new DomainError(403, 'forbidden', 'Signup belongs to another site');
    if (w.supervisor_id && w.supervisor_id !== requester.id) throw new DomainError(403, 'forbidden', 'Signup was sent to another supervisor');
    if (w.status !== 'pending') throw new DomainError(409, 'already_decided', `Signup ${id} is already ${w.status}`);
    const status = approve ? 'active' : 'rejected';
    await store.update('workers', id, { status, supervisor_id: approve ? requester.id : null });
    return { worker_id: id, status, receipt: { action: approve ? 'signup_approved' : 'signup_rejected', worker_id: id, status, supervisor: requester.name } };
  }

  async function setAvatar(workerId, avatar) {
    if (avatar !== null && !AVATARS.includes(avatar)) throw new DomainError(400, 'invalid_input', `avatar must be one of ${AVATARS.join(', ')} or null`);
    await getWorker(workerId);
    await store.update('workers', workerId, { avatar });
    return shape.worker(await getWorker(workerId));
  }

  return {
    setAvatar, signupOptions, signup, createSupervisorCompany, listSignups, decideSignup,
    getWorker, resolveMachine, machineStatus, previousIncidents, workerContext, createTicket,
    getTicket, listTickets, updateTicketStatus, applyTicketStatus, requestReassignment, decideReassignment,
    listReassignments, notifySupervisor, listNotifications, computePriority, notify,
  };
}
