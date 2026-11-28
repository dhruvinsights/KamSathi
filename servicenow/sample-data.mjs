// Loads sample companies and Incidents into a ServiceNow instance (the same plant story as the
// Salesforce sample data). Safe to run more than once: records are matched by name / short description.
// usage: make servicenow-sample-data   (reads SERVICENOW_* from services/ops-api/.env)
// The KamSathi integration user has the itil role: it can create Incidents but not companies, and
// it cannot set an Incident's company. Create the companies and links once as an admin if needed.
const { SERVICENOW_INSTANCE_URL: base, SERVICENOW_USERNAME: user, SERVICENOW_PASSWORD: pass } = process.env;
if (!base || !user || !pass) { console.error('Set SERVICENOW_INSTANCE_URL, SERVICENOW_USERNAME and SERVICENOW_PASSWORD'); process.exit(1); }
const auth = `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;

async function call(method, path, body) {
  const r = await fetch(`${base.replace(/\/$/, '')}/api/now${path}`, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000),
    headers: { authorization: auth, accept: 'application/json', 'content-type': 'application/json' },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${j?.error?.message ?? ''}`);
  return j.result;
}
const q = (s) => encodeURIComponent(s);

const COMPANIES = [
  ['Chakan Industries Pvt Ltd', 'Chakan', 'Manufacturing'],
  ['Sahyadri Foods Ltd', 'Pune', 'Food & Beverage'],
  ['Deccan Dairy Co-operative', 'Kolhapur', 'Food & Beverage'],
  ['Konkan Spices & Masala', 'Ratnagiri', 'Food & Beverage'],
  ['Narmada Beverages Pvt Ltd', 'Indore', 'Food & Beverage'],
  ['Vardhan Polymers', 'Aurangabad', 'Chemicals'],
  ['Indus Automation Systems', 'Chakan', 'Engineering'],
  ['Shree Ganesh Engineering Services', 'Bhosari', 'Engineering'],
];

// [short_description, company, urgency, impact, state (1 New, 2 In Progress, 6 Resolved, 7 Closed), description, correlation_id]
const INCIDENTS = [
  ['[MT-0987] Packaging Line 2: sealing jaw overheating', 'Chakan Industries Pvt Ltd', 1, 2, 7, 'Sealing jaw temperature above 210 C; heater controller replaced.', 'MT-0987'],
  ['[MT-1003] Conveyor 4: belt slipping', 'Chakan Industries Pvt Ltd', 2, 2, 7, 'Belt tension adjusted and drive roller lagging renewed.', 'MT-1003'],
  ['[MT-1018] Filling Machine 1: nozzle drip', 'Chakan Industries Pvt Ltd', 3, 3, 7, 'Nozzle seal kit replaced; drip stopped.', 'MT-1018'],
  ['[MT-1027] Packaging Line 2: motor overload trip', 'Chakan Industries Pvt Ltd', 1, 2, 7, 'Overload relay reset; motor current within limits after jaw cleaning.', 'MT-1027'],
  ['Pouch seal strength below spec in batch 2611', 'Sahyadri Foods Ltd', 1, 2, 2, 'Customer QA reports seal strength 18 N vs 25 N spec on 3 pallets of laminated pouches.', null],
  ['Request: revised curd lid artwork proof', 'Deccan Dairy Co-operative', 2, 3, 1, 'Customer needs a new proof of the 400 g curd lid with the updated FSSAI logo.', null],
  ['Shrink sleeve misprint on 500 units', 'Narmada Beverages Pvt Ltd', 2, 3, 6, 'Colour shift on the 250 ml sleeve; units replaced and printer recalibrated.', null],
  ['Servo drive replacement for Packaging Line 2', 'Indus Automation Systems', 1, 2, 2, 'Vendor to replace the X-axis servo drive during the Sunday shutdown.', null],
  ['Compressed air pressure drop in Hall B', 'Chakan Industries Pvt Ltd', 2, 2, 1, 'Header pressure falls to 5.2 bar at shift change; leak survey requested.', null],
  ['Spice pouch zipper not closing on 1 kg pack', 'Konkan Spices & Masala', 2, 2, 2, 'Zipper profile misaligned on the 1 kg stand-up pouch; samples sent for analysis.', null],
];

const companyId = {};
for (const [name, city, industry] of COMPANIES) {
  const found = (await call('GET', `/table/core_company?sysparm_query=name=${q(name)}&sysparm_fields=sys_id&sysparm_limit=1`))[0];
  companyId[name] = found?.sys_id ?? (await call('POST', '/table/core_company?sysparm_fields=sys_id', { name, city, country: 'India', customer: 'true', notes: industry })).sys_id;
  console.log(found ? 'company exists ' : 'company created', name);
}

for (const [short, company, urgency, impact, state, description, correlation] of INCIDENTS) {
  const found = (await call('GET', `/table/incident?sysparm_query=short_description=${q(short)}&sysparm_fields=sys_id,number&sysparm_limit=1`))[0];
  if (found) { console.log('incident exists ', found.number, short); continue; }
  const fields = {
    short_description: short, description, company: companyId[company], urgency: String(urgency), impact: String(impact),
    category: 'hardware', contact_type: correlation ? 'phone' : 'email', state: String(state),
    ...(state >= 6 ? { close_code: 'Resolved – Permanent Fix Applied', close_notes: description } : {}),
    ...(correlation ? { correlation_id: correlation, correlation_display: 'KamSathi' } : {}),
  };
  const r = await call('POST', '/table/incident?sysparm_fields=number', fields);
  console.log('incident created', r.number, short);
}
