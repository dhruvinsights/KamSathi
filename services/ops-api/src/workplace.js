import { DomainError } from './domain.js';
import { chunkDocument } from './policies.js';
import { config } from './config.js';

/**
 * Everything a frontline worker needs beyond the machine: leave, pay, attendance, HR requests,
 * complaints, and the company's own knowledge (uploaded by the admin portal).
 */
const nowIso = () => new Date().toISOString();
const byDate = (f) => (a, b) => (a[f] < b[f] ? 1 : a[f] > b[f] ? -1 : 0);
const bad = (m) => { throw new DomainError(400, 'invalid_input', m); };
const needConfirm = (input, what) => {
  if (input.worker_confirmed !== true) throw new DomainError(409, 'confirmation_required', `Read the ${what} back to the worker and get an explicit yes first.`);
};

export const LEAVE_TYPES = { casual: 'Casual leave', sick: 'Sick leave', earned: 'Earned leave' };
export const HR_TYPES = {
  leave: 'Leave', payslip: 'Payslip or salary query', attendance: 'Attendance correction', salary_advance: 'Salary advance',
  shift_change: 'Shift change', document: 'Letter or certificate', pf_esi: 'PF or ESI query', uniform_ppe: 'Uniform or safety gear', other: 'Other HR request',
};
export const COMPLAINT_CATEGORIES = {
  safety: 'Unsafe condition', harassment: 'Harassment or abuse', wages: 'Wages or overtime', facilities: 'Washroom, water or rest area',
  canteen: 'Canteen or food', transport: 'Company transport', behaviour: 'Behaviour of a colleague or supervisor', discrimination: 'Discrimination', other: 'Other',
};
const URGENT_COMPLAINTS = new Set(['safety', 'harassment', 'discrimination']);
export const KNOWLEDGE_CATEGORIES = ['hr', 'safety', 'sop', 'policy', 'faq', 'company', 'benefits', 'other'];
const DOC_LIMIT = 800_000; // Firestore documents are limited to 1 MiB

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const days = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400_000) + 1;

const shapeHr = (r) => r && ({
  id: r.id, worker_id: r.worker_id, worker_name: r.worker_name ?? null, type: r.type, type_label: HR_TYPES[r.type] ?? r.type,
  leave_type: r.leave_type ?? null, from_date: r.from_date ?? null, to_date: r.to_date ?? null, days: r.days ?? null,
  details: r.details, status: r.status, decision_note: r.decision_note ?? null, language: r.language ?? null,
  report_count: r.report_count ?? 1, follow_ups: r.follow_ups ?? [], created_at: r.created_at, updated_at: r.updated_at,
});
/** Created within the duplicate window (24 h by default). */
const recent = (r) => Date.now() - Date.parse(r.created_at) < config.duplicateWindowHours * 3600_000;
const overlaps = (a, b) => a.from_date <= b.to_date && b.from_date <= a.to_date;

/** Anonymous complaints never reveal who filed them, except to the person themself. */
const shapeComplaint = (c, viewer) => {
  const own = viewer && c.worker_id === viewer.id;
  const hide = c.anonymous && !own;
  return {
    id: c.id, category: c.category, category_label: COMPLAINT_CATEGORIES[c.category] ?? c.category, details: c.details,
    anonymous: !!c.anonymous, worker_id: hide ? null : c.worker_id, worker_name: hide ? null : c.worker_name ?? null,
    priority: c.priority, status: c.status, resolution: c.resolution ?? null, language: c.language ?? null,
    report_count: c.report_count ?? 1, follow_ups: c.follow_ups ?? [],
    created_at: c.created_at, updated_at: c.updated_at,
  };
};

function profileMarkdown(p) {
  return [
    ['About the company', p.about], ['Address', p.address], ['HR contact', p.hr_contact],
    ['Emergency numbers', p.emergency_numbers], ['Canteen timings', p.canteen], ['Company bus and transport', p.transport],
    ['Medical room and first aid', p.medical], ['Salary pay day', p.pay_day],
    ['Company holidays', (p.holidays ?? []).map((h) => `${h.date}: ${h.name}`).join('\n')],
  ].filter(([, v]) => v).map(([h, v]) => `## ${h}\n${v}`).join('\n\n');
}

export function createWorkplace({ store, domain, policies, events }) {
  const companyIdOf = async (w) => (await store.get('sites', w.site_id))?.company_id ?? null;
  const supervisorsOf = async (w) => {
    if (w.supervisor_id) return [w.supervisor_id];
    return (await store.query('workers', [['role', '==', 'supervisor']])).filter((s) => s.site_id === w.site_id).map((s) => s.id);
  };
  const isStaff = (a) => ['supervisor', 'technician'].includes(a.role);

  // ---------------- HR ----------------
  async function myHr(workerId) {
    const w = await domain.getWorker(workerId);
    const company = await store.get('companies', await companyIdOf(w));
    const requests = (await store.query('hr_requests', [['worker_id', '==', w.id]])).sort(byDate('created_at'));
    const hr = w.hr ?? {};
    return {
      worker: { id: w.id, name: w.name, department: w.department, shift_id: w.shift_id },
      leave_balance: hr.leave_balance ?? null,
      leave_types: LEAVE_TYPES,
      latest_payslip: (hr.payslips ?? []).slice().sort((a, b) => (a.month < b.month ? 1 : -1))[0] ?? null,
      attendance_this_month: hr.attendance ?? null,
      open_requests: requests.filter((r) => r.status === 'pending').map(shapeHr),
      recent_requests: requests.slice(0, 5).map(shapeHr),
      upcoming_holidays: (company?.profile?.holidays ?? []).filter((h) => h.date >= nowIso().slice(0, 10)).slice(0, 4),
      hr_contact: company?.profile?.hr_contact ?? null,
    };
  }

  async function createHr(w, data, receiptAction) {
    const seq = await store.nextNumber('hr_requests', 2001);
    const id = `HR-${seq}`;
    const ts = nowIso();
    const doc = { seq, worker_id: w.id, worker_name: w.name, site_id: w.site_id, status: 'pending', created_at: ts, updated_at: ts, ...data };
    await store.set('hr_requests', id, doc);
    for (const s of await supervisorsOf(w)) {
      await domain.notify({ to: s, from: w.id, severity: 'info', ref_id: id, message: `${w.name} raised ${id}: ${HR_TYPES[data.type]}${data.days ? ` (${data.days} day${data.days > 1 ? 's' : ''})` : ''}` });
    }
    const out = shapeHr({ id, ...doc });
    events.emit('hr', out);
    return { request: out, receipt: { action: receiptAction, request_id: id, type: data.type, status: 'pending', worker_confirmed: true } };
  }

  async function applyLeave(workerId, input) {
    const w = await domain.getWorker(workerId);
    const leave_type = String(input.leave_type ?? '').toLowerCase();
    if (!LEAVE_TYPES[leave_type]) bad(`leave_type must be one of ${Object.keys(LEAVE_TYPES).join(', ')}`);
    const { from_date, to_date = input.from_date } = input;
    if (!DATE.test(from_date ?? '') || !DATE.test(to_date ?? '')) bad('Dates must be YYYY-MM-DD');
    const n = days(from_date, to_date);
    if (n < 1 || n > 60) bad('to_date must be on or after from_date (at most 60 days)');
    if (from_date < new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10)) bad('Leave cannot start more than 7 days in the past');
    const balance = w.hr?.leave_balance?.[leave_type];
    if (typeof balance === 'number' && balance < n) {
      throw new DomainError(409, 'insufficient_balance', `Only ${balance} ${LEAVE_TYPES[leave_type].toLowerCase()} day(s) left, ${n} requested`);
    }
    // The same leave applied twice (overlapping dates, still pending or approved) is a duplicate.
    const mine = await store.query('hr_requests', [['worker_id', '==', w.id]]);
    const clash = mine.find((r) => r.type === 'leave' && ['pending', 'approved'].includes(r.status) && overlaps(r, { from_date, to_date }));
    if (clash) {
      throw new DomainError(409, 'duplicate_leave',
        `Leave ${clash.id} (${clash.from_date} to ${clash.to_date}) is already ${clash.status} for these dates. Nothing new was filed.`);
    }
    needConfirm(input, 'leave dates and type');
    return createHr(w, {
      type: 'leave', leave_type, from_date, to_date, days: n, language: input.language ?? null,
      details: String(input.reason ?? LEAVE_TYPES[leave_type]).slice(0, 500),
    }, 'leave_applied');
  }

  async function raiseHrRequest(workerId, input) {
    const w = await domain.getWorker(workerId);
    const type = String(input.type ?? '');
    if (!HR_TYPES[type] || type === 'leave') bad(`type must be one of ${Object.keys(HR_TYPES).filter((t) => t !== 'leave').join(', ')} (use apply_leave for leave)`);
    const details = String(input.details ?? '').trim();
    if (details.length < 3) bad('details are required');
    needConfirm(input, 'request');
    const mine = await store.query('hr_requests', [['worker_id', '==', w.id]]);
    const same = mine.filter((r) => r.type === type && r.status === 'pending' && recent(r)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
    if (same) return followUp('hr_requests', same, w, details, 'hr_request_followed_up', HR_TYPES[type]);
    return createHr(w, { type, details: details.slice(0, 1000), language: input.language ?? null }, 'hr_request_raised');
  }

  async function listHr(requester, { status } = {}) {
    const rows = requester.role === 'operator'
      ? await store.query('hr_requests', [['worker_id', '==', requester.id]])
      : (await store.query('hr_requests', [['site_id', '==', requester.site_id]]));
    return rows.filter((r) => !status || r.status === status).sort(byDate('created_at')).slice(0, 100).map(shapeHr);
  }

  async function decideHr(actor, id, { approve, note }) {
    if (actor.role !== 'supervisor') throw new DomainError(403, 'forbidden', 'Only supervisors can decide HR requests');
    const r = await store.get('hr_requests', id);
    if (!r || r.site_id !== actor.site_id) throw new DomainError(404, 'not_found', `${id} not found`);
    if (r.status !== 'pending') throw new DomainError(409, 'already_decided', `${id} is already ${r.status}`);
    const status = r.type === 'leave' ? (approve ? 'approved' : 'rejected') : (approve ? 'resolved' : 'rejected');
    await store.update('hr_requests', id, { status, decision_note: note ?? null, decided_by: actor.id, updated_at: nowIso() });
    if (r.type === 'leave' && approve) {
      const w = await domain.getWorker(r.worker_id);
      const bal = w.hr?.leave_balance;
      if (bal && typeof bal[r.leave_type] === 'number') {
        await store.update('workers', w.id, { hr: { ...w.hr, leave_balance: { ...bal, [r.leave_type]: Math.max(0, bal[r.leave_type] - r.days) } } });
      }
    }
    await domain.notify({ to: r.worker_id, from: actor.id, severity: 'info', ref_id: id, message: `${id} (${HR_TYPES[r.type]}) ${status}${note ? `: ${note}` : ''}` });
    const out = shapeHr({ ...r, id, status, decision_note: note ?? null });
    events.emit('hr', out);
    return { request: out, receipt: { action: `hr_request_${status}`, request_id: id, status } };
  }

  // ---------------- complaints ----------------
  async function fileComplaint(workerId, input) {
    const w = await domain.getWorker(workerId);
    const category = String(input.category ?? 'other');
    if (!COMPLAINT_CATEGORIES[category]) bad(`category must be one of ${Object.keys(COMPLAINT_CATEGORIES).join(', ')}`);
    const details = String(input.details ?? '').trim();
    if (details.length < 5) bad('details are required');
    needConfirm(input, 'complaint');
    // The same complaint again within a day, still open: add to it and remind the supervisor, no duplicate.
    const mine = await store.query('complaints', [['worker_id', '==', w.id]]);
    const same = mine.filter((c) => c.category === category && ['submitted', 'under_review'].includes(c.status) && recent(c))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
    if (same) return followUp('complaints', same, w, details, 'complaint_followed_up', COMPLAINT_CATEGORIES[category]);
    const seq = await store.nextNumber('complaints', 3001);
    const id = `GRV-${seq}`;
    const ts = nowIso();
    const anonymous = input.anonymous === true;
    const priority = URGENT_COMPLAINTS.has(category) ? 'high' : 'normal';
    const doc = { seq, worker_id: w.id, worker_name: w.name, site_id: w.site_id, category, details: details.slice(0, 2000), anonymous,
      priority, status: 'submitted', language: input.language ?? null, created_at: ts, updated_at: ts };
    await store.set('complaints', id, doc);
    const who = anonymous ? 'An anonymous worker' : w.name;
    for (const s of await supervisorsOf(w)) {
      await domain.notify({ to: s, from: anonymous ? null : w.id, severity: priority === 'high' ? 'high' : 'info', ref_id: id,
        message: `${who} filed ${id}: ${COMPLAINT_CATEGORIES[category]}` });
    }
    const out = shapeComplaint({ id, ...doc }, null);
    events.emit('complaint', out);
    return { complaint: shapeComplaint({ id, ...doc }, w), receipt: { action: 'complaint_filed', complaint_id: id, category, anonymous, priority, status: 'submitted', worker_confirmed: true } };
  }

  /** Adds a repeat report to an existing complaint or HR request and reminds the supervisors. */
  async function followUp(collection, rec, w, details, action, label) {
    const ts = nowIso();
    const report_count = (rec.report_count ?? 1) + 1;
    const follow_ups = [...(rec.follow_ups ?? []), { at: ts, details: details.slice(0, 1000) }];
    await store.update(collection, rec.id, { report_count, follow_ups, updated_at: ts });
    const who = rec.anonymous ? 'An anonymous worker' : w.name;
    for (const s of await supervisorsOf(w)) {
      await domain.notify({ to: s, from: rec.anonymous ? null : w.id, severity: 'high', ref_id: rec.id,
        message: `Reminder: ${who} followed up on ${rec.id} (${label}), ${report_count} times in ${config.duplicateWindowHours} h.` });
    }
    const updated = { ...rec, report_count, follow_ups, updated_at: ts };
    if (collection === 'complaints') {
      const out = shapeComplaint(updated, null);
      events.emit('complaint', out);
      return { complaint: shapeComplaint(updated, w), receipt: { action, complaint_id: rec.id, category: rec.category, anonymous: !!rec.anonymous,
        priority: rec.priority, status: rec.status, report_count, duplicate_of_existing: true, worker_confirmed: true } };
    }
    const out = shapeHr(updated);
    events.emit('hr', out);
    return { request: out, receipt: { action, request_id: rec.id, type: rec.type, status: rec.status, report_count, duplicate_of_existing: true, worker_confirmed: true } };
  }

  async function listComplaints(requester) {
    const rows = requester.role === 'operator'
      ? await store.query('complaints', [['worker_id', '==', requester.id]])
      : await store.query('complaints', [['site_id', '==', requester.site_id]]);
    return rows.sort(byDate('created_at')).slice(0, 100).map((c) => shapeComplaint(c, requester));
  }

  async function updateComplaint(actor, id, { status, resolution }) {
    if (actor.role !== 'supervisor') throw new DomainError(403, 'forbidden', 'Only supervisors can update complaints');
    const allowed = ['under_review', 'resolved', 'closed'];
    if (!allowed.includes(status)) bad(`status must be one of ${allowed.join(', ')}`);
    const c = await store.get('complaints', id);
    if (!c || c.site_id !== actor.site_id) throw new DomainError(404, 'not_found', `${id} not found`);
    await store.update('complaints', id, { status, resolution: resolution ?? c.resolution ?? null, updated_at: nowIso() });
    await domain.notify({ to: c.worker_id, from: actor.id, severity: 'info', ref_id: id, message: `${id} is now ${status.replace('_', ' ')}${resolution ? `: ${resolution}` : ''}` });
    const out = shapeComplaint({ ...c, id, status, resolution: resolution ?? c.resolution ?? null }, actor);
    events.emit('complaint', out);
    return { complaint: out, receipt: { action: 'complaint_updated', complaint_id: id, status } };
  }

  // ---------------- company knowledge ----------------
  /** Uploaded documents plus each company's profile, so "canteen kab khulta hai?" always finds an answer. */
  async function reindex() {
    const [docs, companies] = await Promise.all([store.query('knowledge_docs', []), store.query('companies', [])]);
    const profiles = companies.filter((c) => c.profile).map((c) => ({ id: `PROFILE-${c.id}`, title: 'Company profile', category: 'company',
      format: 'markdown', language: 'en', company_id: c.id, text: profileMarkdown(c.profile) }));
    policies.setUploaded([...docs, ...profiles].flatMap((d) => chunkDocument(d)));
    return docs.length;
  }

  const shapeDoc = (d) => ({ id: d.id, title: d.title, category: d.category, language: d.language, format: d.format,
    chars: d.text?.length ?? 0, chunks: chunkDocument(d).length, created_at: d.created_at, created_by: d.created_by ?? null });

  async function listKnowledge(actor) {
    const company = await companyIdOf(actor);
    const docs = await store.query('knowledge_docs', [['company_id', '==', company]]);
    return docs.sort(byDate('created_at')).map(shapeDoc);
  }

  /** Bulk upload: up to 50 documents per call. Each is validated before anything is written. */
  async function addKnowledge(actor, input) {
    if (actor.role !== 'supervisor') throw new DomainError(403, 'forbidden', 'Only supervisors can add company knowledge');
    const list = Array.isArray(input?.documents) ? input.documents : [];
    if (!list.length || list.length > 50) bad('Send 1-50 documents');
    const company_id = await companyIdOf(actor);
    const clean = list.map((d, i) => {
      const title = String(d.title ?? '').trim().slice(0, 120);
      const text = String(d.text ?? '').replace(/\u0000/g, '').trim();
      const format = ['markdown', 'text', 'csv'].includes(d.format) ? d.format : 'text';
      const category = KNOWLEDGE_CATEGORIES.includes(d.category) ? d.category : 'other';
      if (!title) bad(`Document ${i + 1} needs a title`);
      if (text.length < 20) bad(`"${title}" has too little text (is it a scanned PDF?)`);
      if (text.length > DOC_LIMIT) bad(`"${title}" is too large (max ${DOC_LIMIT.toLocaleString()} characters); split it into parts`);
      return { title, text, format, category, language: String(d.language ?? 'en').slice(0, 10) };
    });
    const ids = [];
    for (const d of clean) {
      const id = `KB-${await store.nextNumber('knowledge_docs', 1001)}`;
      await store.set('knowledge_docs', id, { ...d, company_id, created_by: actor.id, created_at: nowIso() });
      ids.push(id);
    }
    await reindex();
    events.emit('knowledge', { ids });
    const docs = await Promise.all(ids.map(async (id) => shapeDoc({ id, ...(await store.get('knowledge_docs', id)) })));
    return { documents: docs, receipt: { action: 'knowledge_added', count: ids.length, chunks: docs.reduce((s, d) => s + d.chunks, 0) } };
  }

  async function deleteKnowledge(actor, id) {
    if (actor.role !== 'supervisor') throw new DomainError(403, 'forbidden', 'Only supervisors can remove company knowledge');
    const d = await store.get('knowledge_docs', id);
    if (!d || d.company_id !== (await companyIdOf(actor))) throw new DomainError(404, 'not_found', `${id} not found`);
    await store.delete('knowledge_docs', id);
    await reindex();
    return { receipt: { action: 'knowledge_removed', id } };
  }

  /** Company profile: shown to workers and indexed as a knowledge document. */
  async function getProfile(actor) {
    const company = await store.get('companies', await companyIdOf(actor));
    return { company: company && { id: company.id, name: company.name }, profile: company?.profile ?? {} };
  }

  async function setProfile(actor, input) {
    if (actor.role !== 'supervisor') throw new DomainError(403, 'forbidden', 'Only supervisors can edit the company profile');
    const company_id = await companyIdOf(actor);
    const str = (v, n = 600) => String(v ?? '').trim().slice(0, n);
    const holidays = (Array.isArray(input.holidays) ? input.holidays : [])
      .map((h) => ({ date: str(h.date, 10), name: str(h.name, 80) })).filter((h) => DATE.test(h.date) && h.name).sort((a, b) => (a.date < b.date ? -1 : 1));
    const profile = {
      about: str(input.about, 2000), address: str(input.address, 300), hr_contact: str(input.hr_contact, 200),
      emergency_numbers: str(input.emergency_numbers, 300), canteen: str(input.canteen, 400), transport: str(input.transport, 600),
      medical: str(input.medical, 400), pay_day: str(input.pay_day, 120), holidays,
    };
    await store.update('companies', company_id, { profile });
    await reindex();
    return { profile, receipt: { action: 'company_profile_updated' } };
  }

  return {
    myHr, applyLeave, raiseHrRequest, listHr, decideHr,
    fileComplaint, listComplaints, updateComplaint,
    listKnowledge, addKnowledge, deleteKnowledge, getProfile, setProfile, reindex,
    options: { leave_types: LEAVE_TYPES, hr_types: HR_TYPES, complaint_categories: COMPLAINT_CATEGORIES, knowledge_categories: KNOWLEDGE_CATEGORIES },
  };
}
