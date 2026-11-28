import { json, tx } from './db.js';
import { config } from './config.js';

export class DomainError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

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

// ---------- rows -> API shapes ----------
export const shape = {
  worker: (w) => w && ({
    id: w.id, name: w.name, role: w.role, site_id: w.site_id, department: w.department,
    shift_id: w.shift_id, preferred_language: w.preferred_language, skills: json.parse(w.skills, []),
    supervisor_id: w.supervisor_id, status: w.status ?? 'active',
      email: w.email ?? null,
  }),
  machine: (m) => m && ({
    id: m.id, name: m.name, line: m.line, department: m.department, skill_group: m.skill_group,
    status: m.status, assigned_worker_id: m.assigned_worker_id, production_critical: !!m.production_critical,
  }),
  ticket: (t) => t && ({
    id: t.id, worker_id: t.worker_id, machine_id: t.machine_id, description: t.description, symptom: t.symptom,
    still_down: !!t.still_down, safety_hazard: !!t.safety_hazard, priority: t.priority, status: t.status,
    assigned_team: t.assigned_team, assignee_id: t.assignee_id, recurring: !!t.recurring,
    linked_ticket_ids: json.parse(t.linked_ticket_ids, []), language: t.language, source: t.source,
    created_at: t.created_at, updated_at: t.updated_at,
  }),
  reassignment: (r) => r && ({
    id: r.id, worker_id: r.worker_id, from_machine_id: r.from_machine_id, to_machine_id: r.to_machine_id,
    reason: r.reason, status: r.status, policy_ref: r.policy_ref, decision_reason: r.decision_reason,
    decided_by: r.decided_by, created_at: r.created_at, decided_at: r.decided_at,
  }),
};

export function createDomain(db, events) {
  const q = {
    worker: db.prepare('SELECT * FROM workers WHERE id = ?'),
    machine: db.prepare('SELECT * FROM machines WHERE id = ?'),
    machinesBySite: db.prepare('SELECT * FROM machines WHERE site_id = ?'),
    machinesByWorker: db.prepare('SELECT * FROM machines WHERE assigned_worker_id = ?'),
    shift: db.prepare('SELECT * FROM shifts WHERE id = ?'),
    site: db.prepare('SELECT * FROM sites WHERE id = ?'),
    ticket: db.prepare('SELECT * FROM tickets WHERE id = ?'),
    ticketEvents: db.prepare('SELECT status, note, actor_id, at FROM ticket_events WHERE ticket_id = ? ORDER BY at'),
    ticketsByWorker: db.prepare('SELECT * FROM tickets WHERE worker_id = ? ORDER BY created_at DESC LIMIT ?'),
    openTicketsByWorker: db.prepare("SELECT * FROM tickets WHERE worker_id = ? AND status NOT IN ('resolved','closed') ORDER BY created_at DESC"),
    ticketsByMachineSince: db.prepare('SELECT * FROM tickets WHERE machine_id = ? AND created_at >= ? ORDER BY created_at DESC'),
    openTicketForMachine: db.prepare("SELECT * FROM tickets WHERE machine_id = ? AND status NOT IN ('resolved','closed') ORDER BY created_at DESC LIMIT 1"),
    machineEventsSince: db.prepare('SELECT type, note, at FROM machine_events WHERE machine_id = ? AND at >= ? ORDER BY at DESC'),
    nextTicketSeq: db.prepare('SELECT COALESCE(MAX(seq), 1000) + 1 AS n FROM tickets'),
    nextReassignSeq: db.prepare('SELECT COALESCE(MAX(seq), 2000) + 1 AS n FROM reassignments'),
    reassignment: db.prepare('SELECT * FROM reassignments WHERE id = ?'),
  };

  function getWorker(id) {
    const w = q.worker.get(id);
    if (!w) throw new DomainError(404, 'worker_not_found', `Worker ${id} not found`);
    return w;
  }

  function getMachine(id) {
    const m = q.machine.get(id);
    if (!m) throw new DomainError(404, 'machine_not_found', `Machine ${id} not found`);
    return m;
  }

  function resolveMachine(siteId, query) {
    const needle = normalize(query);
    if (!needle) return [];
    const nTokens = new Set(needle.split(' '));
    const results = [];
    for (const m of q.machinesBySite.all(siteId)) {
      const names = [m.id, m.name, ...json.parse(m.aliases, [])].map(normalize);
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

  function machineStatus(machineId) {
    const m = getMachine(machineId);
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const weekAgo = new Date(Date.now() - config.recurringWindowDays * 86400_000).toISOString();
    const ev = q.machineEventsSince.all(machineId, weekAgo);
    const stops = ev.filter((e) => e.type === 'stop');
    const open = q.openTicketForMachine.get(machineId);
    return {
      machine: shape.machine(m),
      stops_today: stops.filter((e) => e.at >= startOfDay.toISOString()).length,
      stops_last_7_days: stops.length,
      recent_events: ev.slice(0, 6),
      open_ticket: shape.ticket(open) ?? null,
    };
  }

  function previousIncidents(machineId, days = config.recurringWindowDays) {
    getMachine(machineId);
    const since = new Date(Date.now() - days * 86400_000).toISOString();
    return q.ticketsByMachineSince.all(machineId, since).map((t) => ({
      ...shape.ticket(t),
      resolution_note: q.ticketEvents.all(t.id).at(-1)?.note ?? null,
    }));
  }

  function workerContext(workerId) {
    const w = getWorker(workerId);
    const supervisor = w.supervisor_id ? q.worker.get(w.supervisor_id) : null;
    return {
      worker: shape.worker(w),
      site: q.site.get(w.site_id),
      shift: q.shift.get(w.shift_id),
      supervisor: supervisor ? { id: supervisor.id, name: supervisor.name } : null,
      assigned_machines: q.machinesByWorker.all(w.id).map(shape.machine),
      open_tickets: q.openTicketsByWorker.all(w.id).map(shape.ticket),
    };
  }

  function computePriority({ safety_hazard, still_down, recurring, production_critical }) {
    if (safety_hazard) return 'critical';
    if (still_down && (recurring || production_critical)) return 'high';
    if (still_down || recurring) return 'medium';
    return 'low';
  }

  function notify({ to, from, severity, message, ref_id }) {
    const r = db.prepare('INSERT INTO notifications (to_worker_id,from_worker_id,severity,message,ref_id,created_at) VALUES (?,?,?,?,?,?)')
      .run(to, from ?? null, severity, message, ref_id ?? null, nowIso());
    const n = { id: Number(r.lastInsertRowid), to_worker_id: to, from_worker_id: from, severity, message, ref_id, created_at: nowIso() };
    events.emit('notification', n);
    return n;
  }

  function createTicket(workerId, input) {
    const w = getWorker(workerId);
    if (input.worker_confirmed !== true) {
      throw new DomainError(409, 'confirmation_required', 'Read the ticket details back to the worker and get an explicit yes before submitting.');
    }
    const m = getMachine(input.machine_id);
    if (m.site_id !== w.site_id) throw new DomainError(403, 'forbidden', 'Machine belongs to a different site');
    if (!input.description || String(input.description).trim().length < 3) {
      throw new DomainError(400, 'invalid_input', 'description is required');
    }

    return tx(db, () => {
      const existingOpen = q.openTicketForMachine.get(m.id);
      const prior = previousIncidents(m.id).filter((t) => !existingOpen || t.id !== existingOpen.id);
      const status = machineStatus(m.id);
      // Recurrence is decided from records, not from what the model heard.
      const recurring = prior.length > 0 || status.stops_today >= 2;
      const linked = prior.map((t) => t.id);
      if (existingOpen) linked.unshift(existingOpen.id);

      const still_down = input.still_down !== false;
      const safety_hazard = input.safety_hazard === true;
      const priority = computePriority({ safety_hazard, still_down, recurring, production_critical: !!m.production_critical });
      const seq = q.nextTicketSeq.get().n;
      const id = `MT-${seq}`;
      const ts = nowIso();
      const team = `Maintenance - ${m.department}`;
      const assignee = db.prepare("SELECT id, name FROM workers WHERE role = 'technician' AND site_id = ? LIMIT 1").get(w.site_id);

      db.prepare(`INSERT INTO tickets (id,seq,worker_id,machine_id,description,symptom,still_down,safety_hazard,priority,status,assigned_team,assignee_id,recurring,linked_ticket_ids,language,source,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        id, seq, w.id, m.id, String(input.description).slice(0, 1000), input.symptom ?? null,
        still_down ? 1 : 0, safety_hazard ? 1 : 0, priority, assignee ? 'assigned' : 'open', team,
        assignee?.id ?? null, recurring ? 1 : 0, json.str(linked), input.language ?? null, 'voice', ts, ts,
      );
      db.prepare('INSERT INTO ticket_events (ticket_id,status,note,actor_id,at) VALUES (?,?,?,?,?)')
        .run(id, 'open', 'Reported by voice', w.id, ts);
      if (assignee) {
        db.prepare('INSERT INTO ticket_events (ticket_id,status,note,actor_id,at) VALUES (?,?,?,?,?)')
          .run(id, 'assigned', `Auto-assigned to ${assignee.name}`, 'system', ts);
      }
      if (still_down) {
        db.prepare("UPDATE machines SET status = 'down' WHERE id = ?").run(m.id);
        db.prepare('INSERT INTO machine_events (machine_id,type,note,at) VALUES (?,?,?,?)').run(m.id, 'stop', `Reported in ${id}`, ts);
      }

      const notified = [];
      if (w.supervisor_id && (priority === 'high' || priority === 'critical')) {
        const msg = `${recurring ? 'Recurring breakdown' : 'Breakdown'} on ${m.name} reported by ${w.name} (${id}, ${priority}).`;
        notified.push(notify({ to: w.supervisor_id, from: w.id, severity: priority === 'critical' ? 'emergency' : 'high', message: msg, ref_id: id }));
      }
      if (assignee) notified.push(notify({ to: assignee.id, from: w.id, severity: 'info', message: `New ticket ${id} on ${m.name}`, ref_id: id }));

      const ticket = shape.ticket(q.ticket.get(id));
      events.emit('ticket', ticket);
      return {
        ticket,
        receipt: {
          action: 'maintenance_ticket_created',
          ticket_id: id,
          worker_confirmed: true,
          machine: m.name,
          priority,
          recurring,
          linked_previous_incident: linked.length > 0,
          linked_ticket_ids: linked,
          assigned_team: team,
          assignee: assignee?.name ?? null,
          supervisor_notified: notified.some((n) => n.to_worker_id === w.supervisor_id),
          status: ticket.status,
        },
      };
    });
  }

  function getTicket(requester, ticketId) {
    const t = q.ticket.get(String(ticketId).toUpperCase());
    if (!t) throw new DomainError(404, 'ticket_not_found', `Ticket ${ticketId} not found`);
    if (requester.role === 'operator' && t.worker_id !== requester.id) {
      throw new DomainError(403, 'forbidden', 'Workers can only view their own tickets');
    }
    const assignee = t.assignee_id ? q.worker.get(t.assignee_id) : null;
    return {
      ...shape.ticket(t),
      machine_name: q.machine.get(t.machine_id)?.name,
      assignee_name: assignee?.name ?? null,
      history: q.ticketEvents.all(t.id),
    };
  }

  function listTickets(requester, { workerId, status, limit = 50 } = {}) {
    if (requester.role === 'operator') {
      return q.ticketsByWorker.all(requester.id, limit).map(shape.ticket).filter((t) => !status || t.status === status);
    }
    const rows = workerId
      ? q.ticketsByWorker.all(workerId, limit)
      : db.prepare('SELECT * FROM tickets ORDER BY created_at DESC LIMIT ?').all(limit);
    return rows.map(shape.ticket).filter((t) => !status || t.status === status);
  }

  function updateTicketStatus(actor, ticketId, status, note) {
    if (!['supervisor', 'technician'].includes(actor.role)) throw new DomainError(403, 'forbidden', 'Only supervisors and technicians can update tickets');
    const allowed = ['open', 'assigned', 'in_progress', 'resolved', 'closed'];
    if (!allowed.includes(status)) throw new DomainError(400, 'invalid_input', `status must be one of ${allowed.join(', ')}`);
    const t = q.ticket.get(ticketId);
    if (!t) throw new DomainError(404, 'ticket_not_found', `Ticket ${ticketId} not found`);
    const ts = nowIso();
    tx(db, () => {
      db.prepare('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?').run(status, ts, ticketId);
      db.prepare('INSERT INTO ticket_events (ticket_id,status,note,actor_id,at) VALUES (?,?,?,?,?)').run(ticketId, status, note ?? null, actor.id, ts);
      if (status === 'resolved' || status === 'closed') {
        db.prepare("UPDATE machines SET status = 'running' WHERE id = ? AND status IN ('down','maintenance')").run(t.machine_id);
      }
      notify({ to: t.worker_id, from: actor.id, severity: 'info', message: `${ticketId} is now ${status.replace('_', ' ')}${note ? `: ${note}` : ''}`, ref_id: ticketId });
    });
    const updated = getTicket(actor, ticketId);
    events.emit('ticket', updated);
    return updated;
  }

  /**
   * POL-REASSIGN-01: auto-approve when the worker's machine is down with an open ticket,
   * the target is idle/unstaffed, in the worker's skill group and the same site. Otherwise
   * the request goes to the supervisor.
   */
  function requestReassignment(workerId, input) {
    const w = getWorker(workerId);
    if (input.worker_confirmed !== true) {
      throw new DomainError(409, 'confirmation_required', 'Confirm the reassignment with the worker before submitting.');
    }
    const fromId = input.from_machine_id ?? q.machinesByWorker.all(w.id)[0]?.id;
    if (!fromId) throw new DomainError(400, 'invalid_input', 'Worker has no assigned machine; from_machine_id is required');
    const from = getMachine(fromId);
    if (from.assigned_worker_id !== w.id) throw new DomainError(403, 'forbidden', 'Worker is not assigned to the source machine');

    const skills = json.parse(w.skills, []);
    const candidates = q.machinesBySite.all(w.site_id).filter((m) =>
      m.id !== from.id && !m.assigned_worker_id && ['idle', 'running'].includes(m.status) && skills.includes(m.skill_group));
    const target = input.to_machine_id ? getMachine(input.to_machine_id) : candidates[0];
    const openTicket = q.openTicketForMachine.get(from.id);

    const checks = {
      source_machine_down_with_ticket: !!openTicket && from.status !== 'running',
      target_available: !!target && !target.assigned_worker_id && ['idle', 'running'].includes(target.status),
      skill_match: !!target && skills.includes(target.skill_group),
      same_site: !!target && target.site_id === w.site_id,
    };
    const autoApprove = Object.values(checks).every(Boolean);
    const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);

    return tx(db, () => {
      const seq = q.nextReassignSeq.get().n;
      const id = `RA-${seq}`;
      const ts = nowIso();
      const status = autoApprove ? 'approved' : 'pending_supervisor';
      db.prepare(`INSERT INTO reassignments (id,seq,worker_id,from_machine_id,to_machine_id,reason,status,policy_ref,decision_reason,decided_by,created_at,decided_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        id, seq, w.id, from.id, target?.id ?? null, String(input.reason ?? 'Machine down').slice(0, 500), status, 'POL-REASSIGN-01',
        autoApprove ? 'Auto-approved: all policy conditions met' : `Needs supervisor: ${failed.join(', ')}`,
        autoApprove ? 'policy' : null, ts, autoApprove ? ts : null,
      );
      if (autoApprove) {
        db.prepare('UPDATE machines SET assigned_worker_id = NULL WHERE id = ?').run(from.id);
        db.prepare("UPDATE machines SET assigned_worker_id = ?, status = 'running' WHERE id = ?").run(w.id, target.id);
      }
      if (w.supervisor_id) {
        notify({
          to: w.supervisor_id, from: w.id, severity: autoApprove ? 'info' : 'high', ref_id: id,
          message: autoApprove
            ? `${w.name} moved from ${from.name} to ${target.name} (${id}, auto-approved by policy).`
            : `${w.name} requests move from ${from.name}${target ? ` to ${target.name}` : ''} (${id}). Approval needed.`,
        });
      }
      const r = shape.reassignment(q.reassignment.get(id));
      events.emit('reassignment', r);
      return {
        reassignment: r,
        policy_checks: checks,
        receipt: {
          action: autoApprove ? 'reassignment_approved' : 'reassignment_pending_supervisor',
          request_id: id,
          worker_confirmed: true,
          from_machine: from.name,
          to_machine: target?.name ?? null,
          status,
          policy_ref: 'POL-REASSIGN-01',
          awaiting: autoApprove ? null : 'supervisor_approval',
        },
      };
    });
  }

  function decideReassignment(actor, id, approve, reason) {
    if (actor.role !== 'supervisor') throw new DomainError(403, 'forbidden', 'Only supervisors can decide reassignments');
    const r = q.reassignment.get(id);
    if (!r) throw new DomainError(404, 'not_found', `Reassignment ${id} not found`);
    if (r.status !== 'pending_supervisor') throw new DomainError(409, 'already_decided', `Reassignment ${id} is ${r.status}`);
    const ts = nowIso();
    tx(db, () => {
      db.prepare('UPDATE reassignments SET status = ?, decided_by = ?, decision_reason = ?, decided_at = ? WHERE id = ?')
        .run(approve ? 'approved' : 'rejected', actor.id, reason ?? null, ts, id);
      if (approve && r.to_machine_id) {
        db.prepare('UPDATE machines SET assigned_worker_id = NULL WHERE id = ?').run(r.from_machine_id);
        db.prepare("UPDATE machines SET assigned_worker_id = ?, status = 'running' WHERE id = ?").run(r.worker_id, r.to_machine_id);
      }
      notify({ to: r.worker_id, from: actor.id, severity: 'info', ref_id: id, message: `Reassignment ${id} ${approve ? 'approved' : 'rejected'}${reason ? `: ${reason}` : ''}` });
    });
    const updated = shape.reassignment(q.reassignment.get(id));
    events.emit('reassignment', updated);
    return updated;
  }

  function listReassignments(requester, status) {
    const rows = requester.role === 'operator'
      ? db.prepare('SELECT * FROM reassignments WHERE worker_id = ? ORDER BY created_at DESC').all(requester.id)
      : db.prepare('SELECT * FROM reassignments ORDER BY created_at DESC LIMIT 100').all();
    return rows.map(shape.reassignment).filter((r) => !status || r.status === status);
  }

  function notifySupervisor(workerId, { message, severity = 'high', ref_id, worker_confirmed }) {
    const w = getWorker(workerId);
    if (!w.supervisor_id) throw new DomainError(400, 'no_supervisor', 'Worker has no supervisor on record');
    if (severity !== 'emergency' && worker_confirmed !== true) {
      throw new DomainError(409, 'confirmation_required', 'Confirm with the worker before escalating to the supervisor.');
    }
    const sup = q.worker.get(w.supervisor_id);
    const n = notify({ to: sup.id, from: w.id, severity, message: `${w.name}: ${String(message).slice(0, 500)}`, ref_id });
    return {
      notification: n,
      receipt: { action: 'supervisor_notified', notification_id: n.id, supervisor: sup.name, severity, status: 'delivered' },
    };
  }

  function listNotifications(requester) {
    return db.prepare('SELECT * FROM notifications WHERE to_worker_id = ? ORDER BY created_at DESC LIMIT 50').all(requester.id)
      .map((n) => ({ ...n, read: !!n.read }));
  }

  // ---------- self-signup ----------
  const LANGS = ['hi', 'en', 'hinglish', 'mr'];

  function signupOptions() {
    return {
      sites: db.prepare('SELECT id, name, city FROM sites ORDER BY id').all(),
      shifts: db.prepare('SELECT id, name, starts_at, ends_at FROM shifts ORDER BY id').all(),
      departments: db.prepare("SELECT DISTINCT department FROM workers WHERE status = 'active' ORDER BY department").all().map((r) => r.department),
    };
  }

  function signup(input, identity = null) {
    const id = String(input.worker_id ?? '').trim().toUpperCase();
    const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
    const phone = String(input.phone ?? '').replace(/[\s-]/g, '');
    const department = String(input.department ?? '').trim();
    const pin = String(input.pin ?? '');
    const lang = input.preferred_language ?? 'hi';
    const bad = (m) => { throw new DomainError(400, 'invalid_input', m); };
    if (!/^[A-Z0-9][A-Z0-9-]{2,15}$/.test(id)) bad('Worker ID should be 3-16 letters, digits or dashes');
    if (name.length < 2 || name.length > 60) bad('Name should be 2-60 characters');
    if (!/^\+?\d{10,13}$/.test(phone)) bad('Phone number should be 10-13 digits');
    if (!identity && !/^\d{4,6}$/.test(pin)) bad('PIN should be 4-6 digits');
    if (!department || department.length > 40) bad('Department is required');
    if (!LANGS.includes(lang)) bad('Unknown language');
    if (!q.site.get(String(input.site_id ?? ''))) bad('Unknown site');
    if (!q.shift.get(String(input.shift_id ?? ''))) bad('Unknown shift');
    if (q.worker.get(id)) throw new DomainError(409, 'worker_exists', `Worker ID ${id} is already registered`);

    const at = nowIso();
    // With Firebase sign-in no PIN is stored; the column keeps an unusable placeholder.
    db.prepare(`INSERT INTO workers (id,name,role,site_id,department,shift_id,preferred_language,skills,supervisor_id,pin,status,phone,created_at,email,firebase_uid)
      VALUES (?,?,'operator',?,?,?,?,'[]',NULL,?,'pending',?,?,?,?)`)
      .run(id, name, input.site_id, department, input.shift_id, lang, identity ? '!firebase' : pin, phone, at,
        identity?.email ?? null, identity?.uid ?? null);
    const sups = db.prepare("SELECT id FROM workers WHERE role = 'supervisor' AND site_id = ? AND status = 'active'").all(input.site_id);
    for (const s of sups) notify({ to: s.id, from: id, severity: 'info', message: `New signup waiting for approval: ${name} (${id}), ${department}`, ref_id: id });
    return { worker_id: id, status: 'pending' };
  }

  function listSignups(requester) {
    return db.prepare("SELECT id, name, phone, department, shift_id, preferred_language, created_at FROM workers WHERE status = 'pending' AND site_id = ? ORDER BY created_at")
      .all(requester.site_id);
  }

  function decideSignup(requester, id, approve) {
    const w = getWorker(id);
    if (w.site_id !== requester.site_id) throw new DomainError(403, 'forbidden', 'Signup belongs to another site');
    if (w.status !== 'pending') throw new DomainError(409, 'already_decided', `Signup ${id} is already ${w.status}`);
    const status = approve ? 'active' : 'rejected';
    db.prepare('UPDATE workers SET status = ?, supervisor_id = ? WHERE id = ?').run(status, approve ? requester.id : null, id);
    return { worker_id: id, status, receipt: { action: approve ? 'signup_approved' : 'signup_rejected', worker_id: id, status, supervisor: requester.name } };
  }

  return {
    signupOptions, signup, listSignups, decideSignup,
    getWorker, resolveMachine, machineStatus, previousIncidents, workerContext, createTicket,
    getTicket, listTickets, updateTicketStatus, requestReassignment, decideReassignment,
    listReassignments, notifySupervisor, listNotifications, computePriority,
  };
}
