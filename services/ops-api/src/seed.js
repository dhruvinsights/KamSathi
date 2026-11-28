import { openDb, json } from './db.js';
import { fileURLToPath } from 'node:url';
import { rmSync } from 'node:fs';
import { config } from './config.js';

const hoursAgo = (h, now) => new Date(now.getTime() - h * 3600_000).toISOString();

/**
 * Seeds a realistic demo plant. The story: Packaging Line 2 broke down yesterday (MT-1039),
 * stopped once earlier today, and the operator is about to report it again -> MT-1042.
 */
export function seed(db, now = new Date()) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM sites').get().n;
  if (count > 0) return false;

  const ins = (sql) => db.prepare(sql);
  ins('INSERT INTO sites VALUES (?,?,?)').run('PUN-01', 'Chakan Plant 1', 'Pune');

  const shift = ins('INSERT INTO shifts VALUES (?,?,?,?)');
  shift.run('A', 'Shift A (Morning)', '06:00', '14:00');
  shift.run('B', 'Shift B (Afternoon)', '14:00', '22:00');
  shift.run('C', 'Shift C (Night)', '22:00', '06:00');

  const worker = ins(`INSERT INTO workers (id,name,role,site_id,department,shift_id,preferred_language,skills,supervisor_id,pin)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  worker.run('S-201', 'Meena Kulkarni', 'supervisor', 'PUN-01', 'Packaging', 'A', 'hi', json.str(['packaging', 'filling']), null, '2010');
  worker.run('T-301', 'Imran Shaikh', 'technician', 'PUN-01', 'Maintenance', 'A', 'hi', json.str(['mechanical', 'electrical']), 'S-201', '3010');
  worker.run('W-101', 'Ramesh Yadav', 'operator', 'PUN-01', 'Packaging', 'A', 'hi', json.str(['packaging']), 'S-201', '1010');
  worker.run('W-102', 'Sunita Patil', 'operator', 'PUN-01', 'Packaging', 'A', 'mr', json.str(['packaging', 'labeling']), 'S-201', '1020');
  worker.run('W-103', 'Arjun Nair', 'operator', 'PUN-01', 'Filling', 'A', 'en', json.str(['filling']), 'S-201', '1030');

  const machine = ins(`INSERT INTO machines (id,name,aliases,line,site_id,department,skill_group,status,assigned_worker_id,production_critical)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  machine.run('PKG-L1', 'Packaging Line 1', json.str(['line 1', 'packing line 1', 'पैकेजिंग लाइन 1', 'लाइन 1', 'line one']), 'Packaging', 'PUN-01', 'Packaging', 'packaging', 'running', 'W-102', 1);
  machine.run('PKG-L2', 'Packaging Line 2', json.str(['line 2', 'packing line 2', 'pack line two', 'पैकेजिंग लाइन 2', 'लाइन 2', 'line two', 'line do']), 'Packaging', 'PUN-01', 'Packaging', 'packaging', 'running', 'W-101', 1);
  machine.run('PKG-L3', 'Packaging Line 3', json.str(['line 3', 'packing line 3', 'पैकेजिंग लाइन 3', 'लाइन 3', 'line three', 'line teen']), 'Packaging', 'PUN-01', 'Packaging', 'packaging', 'idle', null, 0);
  machine.run('FIL-01', 'Filling Machine 1', json.str(['filler 1', 'filling 1', 'फिलिंग मशीन 1']), 'Filling', 'PUN-01', 'Filling', 'filling', 'maintenance', 'W-103', 1);
  machine.run('LBL-02', 'Labeler 2', json.str(['labeling machine 2', 'label machine', 'लेबलर 2']), 'Packaging', 'PUN-01', 'Packaging', 'labeling', 'running', null, 0);
  machine.run('CNV-04', 'Conveyor 4', json.str(['conveyor four', 'belt 4', 'कन्वेयर 4']), 'Packaging', 'PUN-01', 'Packaging', 'packaging', 'running', null, 0);

  const mev = ins('INSERT INTO machine_events (machine_id,type,note,at) VALUES (?,?,?,?)');
  mev.run('PKG-L2', 'stop', 'Sealing jaw jam, motor overload trip', hoursAgo(26, now));
  mev.run('PKG-L2', 'restart', 'Reset by technician', hoursAgo(24, now));
  mev.run('PKG-L2', 'stop', 'Unplanned stop, auto-restarted after reset', hoursAgo(3, now));
  mev.run('PKG-L2', 'restart', 'Operator reset', hoursAgo(2.7, now));
  mev.run('CNV-04', 'stop', 'Belt misalignment', hoursAgo(52, now));

  const ticket = ins(`INSERT INTO tickets (id,seq,worker_id,machine_id,description,symptom,still_down,safety_hazard,priority,status,assigned_team,assignee_id,recurring,linked_ticket_ids,language,source,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const tev = ins('INSERT INTO ticket_events (ticket_id,status,note,actor_id,at) VALUES (?,?,?,?,?)');

  ticket.run('MT-1039', 1039, 'W-101', 'PKG-L2', 'Packaging Line 2 band ho gayi, sealing jaw jam aur motor trip', 'sealing jaw jam / motor overload', 1, 0, 'high', 'resolved', 'Maintenance - Packaging', 'T-301', 0, '[]', 'hi', 'voice', hoursAgo(26, now), hoursAgo(24, now));
  tev.run('MT-1039', 'open', 'Reported by operator', 'W-101', hoursAgo(26, now));
  tev.run('MT-1039', 'in_progress', 'Technician on site', 'T-301', hoursAgo(25.5, now));
  tev.run('MT-1039', 'resolved', 'Jaw cleaned, overload relay reset. Root cause not confirmed.', 'T-301', hoursAgo(24, now));

  ticket.run('MT-1040', 1040, 'W-102', 'CNV-04', 'Conveyor 4 belt misaligned', 'belt misalignment', 1, 0, 'medium', 'resolved', 'Maintenance - Packaging', 'T-301', 0, '[]', 'mr', 'voice', hoursAgo(52, now), hoursAgo(50, now));
  tev.run('MT-1040', 'open', 'Reported by operator', 'W-102', hoursAgo(52, now));
  tev.run('MT-1040', 'resolved', 'Belt realigned', 'T-301', hoursAgo(50, now));

  ticket.run('MT-1041', 1041, 'W-103', 'FIL-01', 'Filling nozzle leaking', 'nozzle leak', 0, 0, 'medium', 'in_progress', 'Maintenance - Filling', 'T-301', 0, '[]', 'en', 'voice', hoursAgo(5, now), hoursAgo(4, now));
  tev.run('MT-1041', 'open', 'Reported by operator', 'W-103', hoursAgo(5, now));
  tev.run('MT-1041', 'in_progress', 'Spare nozzle requested from stores', 'T-301', hoursAgo(4, now));

  // Demo sign-in emails (Firebase Auth). The .demo domain cannot receive mail, so no reset email can leak.
  const email = db.prepare('UPDATE workers SET email = ? WHERE id = ?');
  for (const [id, e] of Object.entries(DEMO_EMAILS)) email.run(e, id);
  return true;
}

export const DEMO_EMAILS = {
  'W-101': 'ramesh@kamsathi.demo', 'W-102': 'sunita@kamsathi.demo', 'W-103': 'arjun@kamsathi.demo',
  'T-301': 'imran@kamsathi.demo', 'S-201': 'meena@kamsathi.demo',
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--reset') && config.dbPath !== ':memory:') {
    for (const sfx of ['', '-wal', '-shm']) rmSync(config.dbPath + sfx, { force: true });
  }
  const db = openDb(config.dbPath);
  console.log(seed(db) ? `Seeded ${config.dbPath}` : 'Database already seeded');
}
