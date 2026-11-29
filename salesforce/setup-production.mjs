/**
 * Production setup for the KamSathi Salesforce org. Idempotent: run it again and it only fills gaps.
 *
 *   node --env-file=services/ops-api/.env salesforce/setup-production.mjs
 *
 * Runs as the External Client App's current Run As user (an admin, the first time). It creates:
 *  - the KamSathi_Integration permission set with least privilege (API, Case read/create/edit, read-only
 *    Account/Contact/Asset, Opportunity and Task edits used by the voice CRM tools, KamSathi fields);
 *  - an API-only integration user "KamSathi Integration" (Minimum Access profile + that permission set);
 *  - the people KamSathi assigns work to: Meena Kulkarni (supervisor) and Imran Shaikh (technician);
 *  - a "Plant Maintenance" Case queue with the technician in it;
 *  - a public "KamSathi" report folder with operational reports (deploy-dashboard.mjs adds the dashboard).
 *
 * Afterwards, switch the External Client App's Run As user to the integration user (Setup → External
 * Client App Manager → KamSathi Ops API → Policies → Run As) and set SALESFORCE_CASE_QUEUE in the
 * Ops API environment if Cases should land in the queue when no technician is assigned.
 *
 * People's logins: set CONTACT_EMAIL (default: the Run As user's email) to an inbox you own; user
 * emails become plus-addresses of it (you+meena@...), so password-reset links reach you.
 */
const base = process.env.SALESFORCE_INSTANCE_URL.replace(/\/$/, '');
const API = '/services/data/v62.0';
const tok = await (await fetch(`${base}/services/oauth2/token`, {
  method: 'POST',
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env.SALESFORCE_CLIENT_ID, client_secret: process.env.SALESFORCE_CLIENT_SECRET }),
})).json();
if (!tok.access_token) throw new Error(`Salesforce auth failed: ${tok.error ?? 'no token'}`);

async function sf(method, path, body) {
  const r = await fetch(base + (path.startsWith('/services') ? path : API + path), {
    method, headers: { authorization: `Bearer ${tok.access_token}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  const t = await r.text();
  let j; try { j = t ? JSON.parse(t) : {}; } catch { j = t; }
  if (!r.ok) throw new Error(`${r.status} ${method} ${path}: ${JSON.stringify(j).slice(0, 500)}`);
  return j;
}
const q = async (soql) => (await sf('GET', `/query?q=${encodeURIComponent(soql)}`)).records;
const one = async (soql) => (await q(soql))[0] ?? null;
const log = (...a) => console.log('·', ...a);

const me = await sf('GET', '/services/oauth2/userinfo');
const orgDomain = new URL(base).hostname.split('.')[0];
const contact = process.env.CONTACT_EMAIL ?? me.email;
const plus = (tag) => contact.replace('@', `+${tag}@`);

// ---------- permission set ----------
const ps = await one("SELECT Id FROM PermissionSet WHERE Name = 'KamSathi_Integration'")
  ?? { Id: (await sf('POST', '/sobjects/PermissionSet', { Name: 'KamSathi_Integration', Label: 'KamSathi Integration' })).id };
await sf('PATCH', `/sobjects/PermissionSet/${ps.Id}`, {
  Description: 'Least privilege for the KamSathi Ops API: mirrors voice tickets to Cases and serves the voice CRM tools.',
  PermissionsApiEnabled: true,
  PermissionsEditTask: true, // Task access is a user permission, not an object permission
});
const OBJECTS = {
  Case: { R: 1, C: 1, E: 1 }, Account: { R: 1 }, Contact: { R: 1 }, Asset: { R: 1 },
  Opportunity: { R: 1, E: 1 },
};
for (const [obj, p] of Object.entries(OBJECTS)) {
  const want = { PermissionsRead: !!p.R, PermissionsCreate: !!p.C, PermissionsEdit: !!p.E, PermissionsDelete: false, PermissionsViewAllRecords: false, PermissionsModifyAllRecords: false };
  const cur = await one(`SELECT Id FROM ObjectPermissions WHERE ParentId='${ps.Id}' AND SobjectType='${obj}'`);
  try {
    if (cur) await sf('PATCH', `/sobjects/ObjectPermissions/${cur.Id}`, want);
    else await sf('POST', '/sobjects/ObjectPermissions', { ParentId: ps.Id, SobjectType: obj, ...want });
  } catch (e) { log(`object ${obj}: ${e.message.slice(0, 160)}`); }
}
const FIELDS = [
  'Case.KamSathi_Ticket_Id__c', 'Case.Linked_Tickets__c', 'Case.Machine__c', 'Case.Recurring_Fault__c', 'Case.Spoken_Language__c',
  'Case.Worker_Id__c', 'Case.Description', 'Case.Priority', 'Case.Reason', 'Case.Type', 'Case.Origin',
  'Opportunity.NextStep', 'Opportunity.Amount', 'Task.Description', 'Task.ActivityDate',
  'Account.Type', 'Account.Industry', 'Account.Phone', 'Account.Description', 'Account.BillingAddress',
  'Contact.Title', 'Contact.Phone', 'Contact.Email', 'Asset.SerialNumber', 'Asset.Status',
];
const readOnly = (f) => /^(Account|Contact|Asset)\./.test(f);
for (const field of FIELDS) {
  const [obj] = field.split('.');
  const cur = await one(`SELECT Id FROM FieldPermissions WHERE ParentId='${ps.Id}' AND Field='${field}'`);
  const want = { PermissionsRead: true, PermissionsEdit: !readOnly(field) };
  try {
    if (cur) await sf('PATCH', `/sobjects/FieldPermissions/${cur.Id}`, want);
    else await sf('POST', '/sobjects/FieldPermissions', { ParentId: ps.Id, SobjectType: obj, Field: field, ...want });
  } catch (e) { if (!/not permissionable|INVALID_FIELD|FIELD_INTEGRITY/.test(e.message)) log(`field ${field}: ${e.message.slice(0, 160)}`); }
}
log('permission set KamSathi_Integration ready');

// ---------- users ----------
const profile = async (name) => (await one(`SELECT Id FROM Profile WHERE Name='${name}'`))?.Id;
async function ensureUser({ alias, first, last, title, profileName, tag, username }) {
  const found = await one(`SELECT Id, IsActive FROM User WHERE Username='${username}'`);
  if (found) { if (!found.IsActive) await sf('PATCH', `/sobjects/User/${found.Id}`, { IsActive: true }); return found.Id; }
  const id = (await sf('POST', '/sobjects/User', {
    Username: username, Email: plus(tag), FirstName: first, LastName: last, Alias: alias, Title: title,
    ProfileId: await profile(profileName), TimeZoneSidKey: 'Asia/Kolkata', LocaleSidKey: 'en_IN', EmailEncodingKey: 'UTF-8',
    LanguageLocaleKey: 'en_US', CompanyName: 'Chakan Industries', Department: 'Plant Maintenance',
  })).id;
  log(`user ${first} ${last} created (${username})`);
  return id;
}
const integrationId = await ensureUser({
  alias: 'ksapi', first: 'KamSathi', last: 'Integration', title: 'API integration (no interactive login)',
  profileName: 'Minimum Access - Salesforce', tag: 'kamsathi-integration', username: `kamsathi.integration@${orgDomain}.kamsathi.app`,
});
const supervisorId = await ensureUser({
  alias: 'mkulk', first: 'Meena', last: 'Kulkarni', title: 'Shift Supervisor, Packaging',
  profileName: 'Standard User', tag: 'meena', username: `meena.kulkarni@${orgDomain}.kamsathi.app`,
});
const technicianId = await ensureUser({
  alias: 'ishai', first: 'Imran', last: 'Shaikh', title: 'Maintenance Technician',
  profileName: 'Standard User', tag: 'imran', username: `imran.shaikh@${orgDomain}.kamsathi.app`,
});
await sf('PATCH', `/sobjects/User/${technicianId}`, { ManagerId: supervisorId });
for (const assignee of [integrationId]) {
  if (!(await one(`SELECT Id FROM PermissionSetAssignment WHERE PermissionSetId='${ps.Id}' AND AssigneeId='${assignee}'`))) {
    await sf('POST', '/sobjects/PermissionSetAssignment', { PermissionSetId: ps.Id, AssigneeId: assignee });
  }
}
log('integration user has KamSathi_Integration');

// ---------- queue ----------
let queue = await one("SELECT Id FROM Group WHERE Type='Queue' AND DeveloperName='KamSathi_Plant_Maintenance'");
if (!queue) {
  queue = { Id: (await sf('POST', '/sobjects/Group', { Name: 'Plant Maintenance', DeveloperName: 'KamSathi_Plant_Maintenance', Type: 'Queue', Email: plus('maintenance') })).id };
  await sf('POST', '/sobjects/QueueSobject', { QueueId: queue.Id, SobjectType: 'Case' });
  log('queue Plant Maintenance created');
}
for (const member of [technicianId, supervisorId]) {
  if (!(await one(`SELECT Id FROM GroupMember WHERE GroupId='${queue.Id}' AND UserOrGroupId='${member}'`))) {
    await sf('POST', '/sobjects/GroupMember', { GroupId: queue.Id, UserOrGroupId: member });
  }
}

// ---------- reports and dashboard ----------
let folder = await one("SELECT Id FROM Folder WHERE Type='Report' AND DeveloperName='KamSathi'");
if (!folder) folder = { Id: (await sf('POST', '/folders', { label: 'KamSathi', name: 'KamSathi', type: 'report' })).id };
let dashFolder = await one("SELECT Id FROM Folder WHERE Type='Dashboard' AND DeveloperName='KamSathi_Dashboards'");
if (!dashFolder) dashFolder = { Id: (await sf('POST', '/folders', { label: 'KamSathi', name: 'KamSathi_Dashboards', type: 'dashboard' })).id };
// Shared with every internal user (view).
for (const f of [folder, dashFolder]) {
  const everyone = await one("SELECT Id FROM Group WHERE Type='Organization'");
  try { await sf('PUT', `/folders/${f.Id}/shares`, { shares: [{ accessType: 'view', shareType: 'organization', shareWithId: everyone.Id }] }); }
  catch (e) { if (!/already|DUPLICATE/i.test(e.message)) log(`folder share: ${e.message.slice(0, 160)}`); }
}

const voice = { column: 'ORIGIN', operator: 'equals', value: 'Voice' };
const REPORTS = [
  { name: 'KamSathi open voice cases', format: 'TABULAR', filters: [voice, { column: 'CLOSED', operator: 'equals', value: 'False' }],
    columns: ['CASE_NUMBER', 'SUBJECT', 'Case.Machine__c', 'PRIORITY', 'STATUS', 'OWNER', 'CREATED_DATEONLY'], groupings: [] },
  { name: 'KamSathi cases by machine', format: 'SUMMARY', filters: [voice], columns: ['CASE_NUMBER', 'SUBJECT', 'PRIORITY', 'STATUS'],
    groupings: ['Case.Machine__c'] },
  { name: 'KamSathi recurring faults', format: 'SUMMARY', filters: [voice, { column: 'Case.Recurring_Fault__c', operator: 'equals', value: 'True' }],
    columns: ['CASE_NUMBER', 'SUBJECT', 'Case.Linked_Tickets__c', 'STATUS', 'CREATED_DATEONLY'], groupings: ['Case.Machine__c'] },
  { name: 'KamSathi cases by status', format: 'SUMMARY', filters: [voice], columns: ['CASE_NUMBER', 'SUBJECT', 'Case.Machine__c'],
    groupings: ['STATUS'] },
  { name: 'KamSathi cases by priority', format: 'SUMMARY', filters: [voice], columns: ['CASE_NUMBER', 'SUBJECT', 'Case.Machine__c', 'STATUS'],
    groupings: ['PRIORITY'] },
  { name: 'KamSathi cases by spoken language', format: 'SUMMARY', filters: [voice], columns: ['CASE_NUMBER', 'SUBJECT'],
    groupings: ['Case.Spoken_Language__c'] },
];
const reportIds = {};
for (const r of REPORTS) {
  const existing = await one(`SELECT Id FROM Report WHERE Name='${r.name}' AND OwnerId='${folder.Id}'`);
  const reportMetadata = {
    name: r.name, reportFormat: r.format, reportType: { type: 'CaseList' }, folderId: folder.Id,
    detailColumns: r.columns, reportFilters: r.filters, reportBooleanFilter: null,
    groupingsDown: r.groupings.map((g) => ({ name: g, sortOrder: 'Asc', dateGranularity: 'None' })),
    standardDateFilter: { column: 'CREATED_DATEONLY', durationValue: 'CUSTOM', startDate: null, endDate: null },
  };
  try {
    reportIds[r.name] = existing ? existing.Id : (await sf('POST', '/analytics/reports', { reportMetadata })).reportMetadata.id;
    if (existing) await sf('PATCH', `/analytics/reports/${existing.Id}`, { reportMetadata: { ...reportMetadata, id: existing.Id } });
  } catch (e) { log(`report ${r.name}: ${e.message.slice(0, 220)}`); }
}
log(`reports: ${Object.keys(reportIds).length}/${REPORTS.length}`);

log('next: node --env-file=services/ops-api/.env salesforce/deploy-dashboard.mjs (the KamSathi Operations dashboard)');
console.log(JSON.stringify({ integrationUser: `kamsathi.integration@${orgDomain}.kamsathi.app`, queueId: queue.Id, reportFolder: folder.Id, dashboardFolder: dashFolder.Id, reports: reportIds }, null, 1));
