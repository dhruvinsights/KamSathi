/**
 * Production setup for the KamSathi ServiceNow instance. Idempotent.
 *
 *   SERVICENOW_ADMIN_USERNAME=admin SERVICENOW_ADMIN_PASSWORD=... \
 *     node --env-file=services/ops-api/.env servicenow/setup-production.mjs
 *
 * Needs an admin login (the API-only kamsathi.integration user cannot create users or groups). Creates:
 *  - Meena Kulkarni (supervisor) and Imran Shaikh (technician) with the itil role;
 *  - the "Plant Maintenance" assignment group (manager Meena, members both) that KamSathi routes Incidents to;
 *  - a "KamSathi" application in the navigator with filtered lists and reports.
 * CONTACT_EMAIL (an inbox you own) gives the people plus-addressed emails so notifications reach you.
 */
const base = process.env.SERVICENOW_INSTANCE_URL.replace(/\/$/, '');
const user = process.env.SERVICENOW_ADMIN_USERNAME, pass = process.env.SERVICENOW_ADMIN_PASSWORD;
if (!user || !pass) throw new Error('Set SERVICENOW_ADMIN_USERNAME and SERVICENOW_ADMIN_PASSWORD');
const H = { authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`, accept: 'application/json', 'content-type': 'application/json' };
const contact = process.env.CONTACT_EMAIL ?? '';
const mail = (tag) => (contact ? contact.replace('@', `+${tag}@`) : '');

const api = async (method, path, body) => {
  const r = await fetch(`${base}/api/now/table/${path}`, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path} ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j.result;
};
const find = async (t, q) => (await api('GET', `${t}?sysparm_limit=1&sysparm_query=${encodeURIComponent(q)}`))[0];
const ensure = async (t, q, body) => (await find(t, q)) ?? api('POST', t, body);

const itil = await find('sys_user_role', 'name=itil');
const meena = await ensure('sys_user', 'user_name=meena.kulkarni', { user_name: 'meena.kulkarni', first_name: 'Meena', last_name: 'Kulkarni',
  title: 'Shift Supervisor, Packaging', email: mail('meena'), active: 'true', time_zone: 'Asia/Kolkata' });
const imran = await ensure('sys_user', 'user_name=imran.shaikh', { user_name: 'imran.shaikh', first_name: 'Imran', last_name: 'Shaikh',
  title: 'Maintenance Technician', email: mail('imran'), manager: meena.sys_id, active: 'true', time_zone: 'Asia/Kolkata' });
for (const u of [meena, imran]) await ensure('sys_user_has_role', `user=${u.sys_id}^role=${itil.sys_id}`, { user: u.sys_id, role: itil.sys_id });
const group = await ensure('sys_user_group', 'name=Plant Maintenance', { name: 'Plant Maintenance',
  description: 'Machine breakdowns reported by voice through KamSathi', manager: meena.sys_id, email: mail('maintenance'), active: 'true' });
for (const u of [imran, meena]) await ensure('sys_user_grmember', `group=${group.sys_id}^user=${u.sys_id}`, { group: group.sys_id, user: u.sys_id });
await ensure('sys_group_has_role', `group=${group.sys_id}^role=${itil.sys_id}`, { group: group.sys_id, role: itil.sys_id });

const app = await ensure('sys_app_application', 'title=KamSathi', { title: 'KamSathi', hint: 'Voice-reported maintenance from the shop floor',
  roles: 'itil', order: '50', active: 'true' });
const lists = [
  ['Voice incidents', 'correlation_display=KamSathi^ORDERBYDESCnumber', 100],
  ['Open voice incidents', 'correlation_display=KamSathi^active=true^ORDERBYpriority', 200],
  ['Recurring faults', 'correlation_display=KamSathi^descriptionLIKERecurring fault^ORDERBYDESCnumber', 300],
  ['Plant Maintenance queue', 'assignment_group.name=Plant Maintenance^active=true^ORDERBYpriority', 400],
  ['Assigned to me', 'correlation_display=KamSathi^assigned_to=javascript:gs.getUserID()^active=true', 500],
];
for (const [title, filter, order] of lists) {
  await ensure('sys_app_module', `application=${app.sys_id}^title=${title}`, { application: app.sys_id, title, name: 'incident',
    link_type: 'LIST', filter, order: String(order), roles: 'itil', active: 'true' });
}
const reports = [
  ['KamSathi incidents by state', 'pie', 'state', 'correlation_display=KamSathi'],
  ['KamSathi incidents by priority', 'bar', 'priority', 'correlation_display=KamSathi'],
  ['KamSathi open incidents by technician', 'bar', 'assigned_to', 'correlation_display=KamSathi^active=true'],
  ['KamSathi incidents per day', 'trend', 'opened_at', 'correlation_display=KamSathi'],
];
let order = 600;
for (const [title, type, field, filter] of reports) {
  const r = await ensure('sys_report', `title=${title}`, { title, table: 'incident', type, field, filter, is_published: 'true', user: 'global',
    roles: 'itil', aggregate: 'COUNT', ...(type === 'trend' ? { trend_field: 'opened_at', interval: 'day' } : {}) });
  const label = title.replace('KamSathi ', 'Report: ');
  await ensure('sys_app_module', `application=${app.sys_id}^title=${label}`, { application: app.sys_id, title: label, link_type: 'DIRECT',
    query: `sys_report_template.do?jvar_report_id=${r.sys_id}`, order: String((order += 10)), roles: 'itil', active: 'true' });
}
console.log('ServiceNow ready: users meena.kulkarni / imran.shaikh, group Plant Maintenance, navigator app KamSathi with lists and reports.');
