import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { createStore, COLLECTIONS } from './store/index.js';
import { hashPin } from './auth/pin.js';
import { CRM_PROVIDERS } from './crm/index.js';

const hoursAgo = (h, now) => new Date(now.getTime() - h * 3600_000).toISOString();

export const DEMO_AVATARS = { 'S-201': 'female', 'T-301': 'male', 'W-101': 'male', 'W-102': 'female', 'W-103': 'male' };

export const DEMO_EMAILS = {
  'W-101': 'ramesh@kamsathi.demo', 'W-102': 'sunita@kamsathi.demo', 'W-103': 'arjun@kamsathi.demo',
  'T-301': 'imran@kamsathi.demo', 'S-201': 'kunalgola019@gmail.com',
};

/**
 * Seeds a realistic demo plant. The story: Packaging Line 2 broke down yesterday (MT-1039),
 * stopped once earlier today, and the operator is about to report it again -> MT-1042.
 */
export async function seed(store, now = new Date(), { crmProvider = config.defaultCrm, crmMirrors = config.defaultCrmMirrors } = {}) {
  if (!(await store.isEmpty('sites'))) return false;

  const primaryCrm = CRM_PROVIDERS[crmProvider] ? crmProvider : 'none';
  await store.set('companies', 'COMP-01', { name: 'Chakan Industries', crm_provider: primaryCrm,
    crm_mirrors: [...new Set(crmMirrors)].filter((m) => CRM_PROVIDERS[m] && m !== primaryCrm) });
  await store.set('sites', 'PUN-01', { name: 'Chakan Plant 1', city: 'Pune', company_id: 'COMP-01' });
  for (const [id, name, starts_at, ends_at] of [['A', 'Shift A (Morning)', '06:00', '14:00'], ['B', 'Shift B (Afternoon)', '14:00', '22:00'], ['C', 'Shift C (Night)', '22:00', '06:00']]) {
    await store.set('shifts', id, { name, starts_at, ends_at });
  }

  const workers = [
    ['S-201', 'Meena Kulkarni', 'supervisor', 'Packaging', 'hi', ['packaging', 'filling'], null, '2010'],
    ['T-301', 'Imran Shaikh', 'technician', 'Maintenance', 'hi', ['mechanical', 'electrical'], 'S-201', '3010'],
    ['W-101', 'Dhruv Chaturvedi', 'operator', 'Packaging', 'hi', ['packaging'], 'S-201', '1010'],
    ['W-102', 'Sunita Patil', 'operator', 'Packaging', 'mr', ['packaging', 'labeling'], 'S-201', '1020'],
    ['W-103', 'Arjun Nair', 'operator', 'Filling', 'en', ['filling'], 'S-201', '1030'],
  ];
  for (const [id, name, role, department, preferred_language, skills, supervisor_id, pin] of workers) {
    await store.set('workers', id, {
      name, role, site_id: 'PUN-01', department, shift_id: 'A', preferred_language, skills, supervisor_id,
      status: 'active', pin_hash: hashPin(pin), email: DEMO_EMAILS[id] ?? null, firebase_uid: null, phone: null, avatar: DEMO_AVATARS[id] ?? null,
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
  await seedWorkplace(store, now);
  return true;
}

const HR_POLICY = `## Leave entitlement
Every permanent worker gets 8 casual leave, 7 sick leave and 15 earned leave days per calendar year.
Casual leave: at most 3 days at a time. Apply at least 1 day before, except emergencies.
Sick leave: more than 2 days in a row needs a doctor's certificate, shown to HR on return.
Earned leave: apply 7 days in advance. Up to 30 unused days carry over to next year.

## Salary and payslips
Salary is paid on the 7th of every month to the registered bank account. If the 7th is a holiday, it is paid the working day before.
Payslips are available from HR or in KamSathi from the 7th. Deductions: PF 12% of basic, ESI 0.75% of gross (if gross is below Rs 21,000).

## Overtime
Overtime is paid at twice the hourly wage, after 9 hours in a day or 48 hours in a week. The supervisor must approve overtime in advance.

## Salary advance
Workers with 6 months of service can take an advance up to 50% of one month's net salary, once every 3 months. It is recovered over the next 2 salaries.

## Attendance
Punch in and out with the biometric machine at Gate 2. Missed punch: raise an attendance correction within 3 days with the supervisor's confirmation.
Arriving more than 15 minutes late three times in a month counts as half a day of casual leave.

## Grievances and complaints
Any worker can raise a complaint by voice in KamSathi, anonymously if they wish. Complaints are acknowledged within 2 working days.
Harassment complaints go to the Internal Committee (POSH), who keep the identity confidential. Retaliation against anyone who complains is not allowed.`;

const FAQ_CSV = `Question,Answer
Canteen timings,"Breakfast 07:30-08:30, lunch 12:30-13:30 (Shift A), dinner 19:30-20:30. Subsidised meal costs Rs 25."
Company bus,"Buses leave Chakan Chowk at 05:20 and 13:20, Talegaon at 05:10 and 13:10. Night shift bus leaves the plant at 06:15."
Uniform and safety shoes,"Two sets of uniform per year and one pair of safety shoes every 12 months. Ask the stores in-charge; damaged shoes are replaced free."
First aid and doctor,"The medical room near Gate 1 is open 24x7 with a nurse. The company doctor visits Monday and Thursday 10:00-13:00."
PF withdrawal,"Apply on the EPFO portal with your UAN. HR (Kavita, extension 214) helps with KYC and UAN activation."
ESI card,"ESI e-Pehchan card is issued in the first month. Use it at any ESIC hospital, the nearest is ESIC Chakan."
Festival bonus,"Diwali bonus is 8.33% of basic for the year, paid with the October salary."`;

/** Profile avatars for demo workers seeded before avatars existed. Safe to run more than once. */
export async function seedAvatars(store) {
  let n = 0;
  for (const [id, avatar] of Object.entries(DEMO_AVATARS)) {
    const w = await store.get('workers', id);
    if (w && w.avatar === undefined) { await store.update('workers', id, { avatar }); n++; }
  }
  return n;
}

/** HR records, company profile and knowledge for the demo plant. Safe to run more than once. */
export async function seedWorkplace(store, now = new Date()) {
  const w101 = await store.get('workers', 'W-101');
  if (!w101 || w101.hr) return false;
  const month = (k) => { const d = new Date(now); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - k); return d.toISOString().slice(0, 7); };
  const pay = (gross, advance = 0, k = 1) => {
    const basic = Math.round(gross * 0.5); const pf = Math.round(basic * 0.12); const esi = Math.round(gross * 0.0075);
    return { month: month(k), gross, basic, deductions: { pf, esi, advance }, net: gross - pf - esi - advance, paid_on: `${month(k - 1)}-07` };
  };
  const hr = {
    'W-101': { leave_balance: { casual: 5, sick: 6, earned: 11 }, payslips: [pay(19800, 2000, 1), pay(19800, 2000, 2)], attendance: { month: month(0), present: 21, absent: 1, late: 2, overtime_hours: 6 } },
    'W-102': { leave_balance: { casual: 7, sick: 7, earned: 14 }, payslips: [pay(18600, 0, 1), pay(18600, 0, 2)], attendance: { month: month(0), present: 22, absent: 0, late: 0, overtime_hours: 0 } },
    'W-103': { leave_balance: { casual: 2, sick: 5, earned: 9 }, payslips: [pay(20400, 0, 1), pay(20400, 0, 2)], attendance: { month: month(0), present: 19, absent: 3, late: 1, overtime_hours: 12 } },
    'T-301': { leave_balance: { casual: 6, sick: 7, earned: 18 }, payslips: [pay(31500, 0, 1)], attendance: { month: month(0), present: 22, absent: 0, late: 0, overtime_hours: 14 } },
    'S-201': { leave_balance: { casual: 8, sick: 7, earned: 20 }, payslips: [pay(46000, 0, 1)], attendance: { month: month(0), present: 22, absent: 0, late: 0, overtime_hours: 0 } },
  };
  for (const [id, data] of Object.entries(hr)) if (await store.get('workers', id)) await store.update('workers', id, { hr: data });

  const year = now.getUTCFullYear();
  const profile = {
    about: 'Chakan Industries makes packaged food products. Chakan Plant 1 runs three shifts with 4 packaging lines and 2 filling lines.',
    address: 'Plot 42, MIDC Phase 2, Chakan, Pune 410501', hr_contact: 'Kavita Deshmukh, HR office near Gate 1, extension 214, 9:30-17:30',
    emergency_numbers: 'Plant emergency 2222 (from any phone), ambulance 108, fire 101, security Gate 1 extension 100',
    canteen: 'Breakfast 07:30-08:30, lunch 12:30-13:30, dinner 19:30-20:30. Meal Rs 25.',
    transport: 'Buses from Chakan Chowk (05:20, 13:20) and Talegaon (05:10, 13:10). Night shift bus leaves at 06:15.',
    medical: 'Medical room near Gate 1, open 24x7 with a nurse. Doctor visits Monday and Thursday 10:00-13:00.',
    pay_day: '7th of every month',
    holidays: [[`${year}-12-25`, 'Christmas'], [`${year + 1}-01-01`, 'New Year'], [`${year + 1}-01-26`, 'Republic Day'], [`${year + 1}-03-04`, 'Holi'], [`${year + 1}-05-01`, 'Maharashtra Day']]
      .map(([date, name]) => ({ date, name })),
  };
  await store.update('companies', 'COMP-01', { profile });
  const at = (h) => hoursAgo(h, now);
  await store.set('knowledge_docs', 'KB-1001', { title: 'HR policy: leave, salary, attendance', category: 'hr', format: 'markdown', language: 'en', text: HR_POLICY, company_id: 'COMP-01', created_by: 'S-201', created_at: at(240) });
  await store.set('knowledge_docs', 'KB-1002', { title: 'Worker FAQ: canteen, bus, benefits', category: 'faq', format: 'csv', language: 'en', text: FAQ_CSV, company_id: 'COMP-01', created_by: 'S-201', created_at: at(200) });
  await store.set('counters', 'knowledge_docs', { value: 1002 });

  const d = (k) => new Date(now.getTime() + k * 86400_000).toISOString().slice(0, 10);
  await store.set('hr_requests', 'HR-2001', { seq: 2001, worker_id: 'W-102', worker_name: 'Sunita Patil', site_id: 'PUN-01', type: 'leave', leave_type: 'casual',
    from_date: d(3), to_date: d(4), days: 2, details: 'Family function in village', status: 'pending', language: 'mr', created_at: at(20), updated_at: at(20) });
  await store.set('hr_requests', 'HR-2002', { seq: 2002, worker_id: 'W-103', worker_name: 'Arjun Nair', site_id: 'PUN-01', type: 'attendance',
    details: 'Missed out-punch on Tuesday, left at 14:05 after full shift', status: 'pending', language: 'en', created_at: at(30), updated_at: at(30) });
  await store.set('counters', 'hr_requests', { value: 2002 });
  await store.set('complaints', 'GRV-3001', { seq: 3001, worker_id: 'W-101', worker_name: 'Dhruv Chaturvedi', site_id: 'PUN-01', category: 'facilities',
    details: 'Drinking water cooler near Packaging Line 2 has not been working for 3 days', anonymous: false, priority: 'normal', status: 'under_review', language: 'hi', created_at: at(50), updated_at: at(40) });
  await store.set('complaints', 'GRV-3002', { seq: 3002, worker_id: 'W-102', worker_name: 'Sunita Patil', site_id: 'PUN-01', category: 'transport',
    details: 'Night shift bus is leaving 15 minutes early, women workers are left waiting at the gate', anonymous: true, priority: 'normal', status: 'submitted', language: 'mr', created_at: at(10), updated_at: at(10) });
  await store.set('counters', 'complaints', { value: 3002 });
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = createStore(config);
  if (process.argv.includes('--reset')) await store.clear(COLLECTIONS);
  const done = await seed(store);
  console.log(done ? `Seeded ${config.store} store${config.store === 'firestore' ? ` (${config.firebaseProjectId})` : ''}` : 'Store already seeded');
  process.exit(0);
}
