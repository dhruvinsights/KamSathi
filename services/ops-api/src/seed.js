import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { createStore, COLLECTIONS } from './store/index.js';
import { hashPin } from './auth/pin.js';
import { CRM_PROVIDERS } from './crm/index.js';

const hoursAgo = (h, now) => new Date(now.getTime() - h * 3600_000).toISOString();

export const DEMO_EMAILS = {
  'W-101': 'ramesh@kamsathi.demo', 'W-102': 'sunita@kamsathi.demo', 'W-103': 'arjun@kamsathi.demo',
  'T-301': 'imran@kamsathi.demo', 'S-201': 'meena@kamsathi.demo',
};

/**
 * Seeds a realistic demo plant. The story: Packaging Line 2 broke down yesterday (MT-1039),
 * stopped once earlier today, and the operator is about to report it again -> MT-1042.
 */
export async function seed(store, now = new Date(), { crmProvider = config.defaultCrm } = {}) {
  if (!(await store.isEmpty('sites'))) return false;

  await store.set('companies', 'COMP-01', { name: 'Chakan Industries', crm_provider: CRM_PROVIDERS[crmProvider] ? crmProvider : 'none' });
  await store.set('sites', 'PUN-01', { name: 'Chakan Plant 1', city: 'Pune', company_id: 'COMP-01' });
  for (const [id, name, starts_at, ends_at] of [['A', 'Shift A (Morning)', '06:00', '14:00'], ['B', 'Shift B (Afternoon)', '14:00', '22:00'], ['C', 'Shift C (Night)', '22:00', '06:00']]) {
    await store.set('shifts', id, { name, starts_at, ends_at });
  }

  const workers = [
    ['S-201', 'Meena Kulkarni', 'supervisor', 'Packaging', 'hi', ['packaging', 'filling'], null, '2010'],
    ['T-301', 'Imran Shaikh', 'technician', 'Maintenance', 'hi', ['mechanical', 'electrical'], 'S-201', '3010'],
    ['W-101', 'Ramesh Yadav', 'operator', 'Packaging', 'hi', ['packaging'], 'S-201', '1010'],
    ['W-102', 'Sunita Patil', 'operator', 'Packaging', 'mr', ['packaging', 'labeling'], 'S-201', '1020'],
    ['W-103', 'Arjun Nair', 'operator', 'Filling', 'en', ['filling'], 'S-201', '1030'],
  ];
  for (const [id, name, role, department, preferred_language, skills, supervisor_id, pin] of workers) {
    await store.set('workers', id, {
      name, role, site_id: 'PUN-01', department, shift_id: 'A', preferred_language, skills, supervisor_id,
      status: 'active', pin_hash: hashPin(pin), email: DEMO_EMAILS[id] ?? null, firebase_uid: null, phone: null,
      created_at: hoursAgo(24 * 90, now),
    });
  }

  const machines = [
    ['PKG-L1', 'Packaging Line 1', ['line 1', 'packing line 1', 'पैकेजिंग लाइन 1', 'लाइन 1', 'line one'], 'Packaging', 'packaging', 'running', 'W-102', true],
    ['PKG-L2', 'Packaging Line 2', ['line 2', 'packing line 2', 'pack line two', 'पैकेजिंग लाइन 2', 'लाइन 2', 'line two', 'line do'], 'Packaging', 'packaging', 'running', 'W-101', true],
    ['PKG-L3', 'Packaging Line 3', ['line 3', 'packing line 3', 'पैकेजिंग लाइन 3', 'लाइन 3', 'line three', 'line teen'], 'Packaging', 'packaging', 'idle', null, false],
    ['FIL-01', 'Filling Machine 1', ['filler 1', 'filling 1', 'फिलिंग मशीन 1'], 'Filling', 'filling', 'maintenance', 'W-103', true],
    ['LBL-02', 'Labeler 2', ['labeling machine 2', 'label machine', 'लेबलर 2'], 'Packaging', 'labeling', 'running', null, false],
    ['CNV-04', 'Conveyor 4', ['conveyor four', 'belt 4', 'कन्वेयर 4'], 'Packaging', 'packaging', 'running', null, false],
  ];
  for (const [id, name, aliases, department, skill_group, status, assigned_worker_id, production_critical] of machines) {
    await store.set('machines', id, { name, aliases, line: department, site_id: 'PUN-01', department, skill_group, status, assigned_worker_id, production_critical });
  }

  for (const [machine_id, type, note, h] of [
    ['PKG-L2', 'stop', 'Sealing jaw jam, motor overload trip', 26], ['PKG-L2', 'restart', 'Reset by technician', 24],
    ['PKG-L2', 'stop', 'Unplanned stop, auto-restarted after reset', 3], ['PKG-L2', 'restart', 'Operator reset', 2.7],
    ['CNV-04', 'stop', 'Belt misalignment', 52],
  ]) await store.add('machine_events', { machine_id, type, note, at: hoursAgo(h, now) });

  const ev = (status, note, actor_id, h) => ({ status, note, actor_id, at: hoursAgo(h, now) });
  const tickets = [
    ['MT-1039', 'W-101', 'PKG-L2', 'Packaging Line 2 band ho gayi, sealing jaw jam aur motor trip', 'sealing jaw jam / motor overload', true, 'high', 'resolved', 'Maintenance - Packaging', 'hi', 26, 24,
      [ev('open', 'Reported by operator', 'W-101', 26), ev('in_progress', 'Technician on site', 'T-301', 25.5), ev('resolved', 'Jaw cleaned, overload relay reset. Root cause not confirmed.', 'T-301', 24)]],
    ['MT-1040', 'W-102', 'CNV-04', 'Conveyor 4 belt misaligned', 'belt misalignment', true, 'medium', 'resolved', 'Maintenance - Packaging', 'mr', 52, 50,
      [ev('open', 'Reported by operator', 'W-102', 52), ev('resolved', 'Belt realigned', 'T-301', 50)]],
    ['MT-1041', 'W-103', 'FIL-01', 'Filling nozzle leaking', 'nozzle leak', false, 'medium', 'in_progress', 'Maintenance - Filling', 'en', 5, 4,
      [ev('open', 'Reported by operator', 'W-103', 5), ev('in_progress', 'Spare nozzle requested from stores', 'T-301', 4)]],
  ];
  for (const [id, worker_id, machine_id, description, symptom, still_down, priority, status, assigned_team, language, c, u, history] of tickets) {
    await store.set('tickets', id, {
      seq: Number(id.slice(3)), worker_id, machine_id, site_id: 'PUN-01', description, symptom, still_down, safety_hazard: false,
      priority, status, assigned_team, assignee_id: 'T-301', recurring: false, linked_ticket_ids: [], language, source: 'voice',
      created_at: hoursAgo(c, now), updated_at: hoursAgo(u, now), history,
    });
  }
  await store.set('counters', 'tickets', { value: 1041 });
  await store.set('counters', 'reassignments', { value: 2000 });
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = createStore(config);
  if (process.argv.includes('--reset')) await store.clear(COLLECTIONS);
  const done = await seed(store);
  console.log(done ? `Seeded ${config.store} store${config.store === 'firestore' ? ` (${config.firebaseProjectId})` : ''}` : 'Store already seeded');
  process.exit(0);
}
