/**
 * Voice-friendly CRM operations: search, account overview, lists, create, update and notes.
 * Each provider maps its own records to one shape:
 *   { type, id, title, subtitle, status, amount?, url? }
 * Writes are limited to an allow-list of record types and fields.
 */
const soslEscape = (s) => String(s).replace(/[?&|!{}[\]()^~*:\\"'+-]/g, (c) => `\\${c}`).slice(0, 80);
const soqlEscape = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").slice(0, 80);
const inr = (n) => (n == null ? null : Number(n) >= 1e7 ? `₹${+(Number(n) / 1e7).toFixed(1)} crore` : `₹${+(Number(n) / 1e5).toFixed(1)} lakh`);

export const WRITABLE = {
  salesforce: { Case: ['Status', 'Priority', 'Subject', 'Description'], Opportunity: ['StageName', 'NextStep', 'CloseDate', 'Amount'], Task: ['Subject', 'Description', 'Status', 'ActivityDate'] },
  servicenow: { incident: ['state', 'urgency', 'impact', 'short_description', 'description'] },
};

export function salesforceOperations(call) {
  const soql = async (q) => (await call('GET', `/query?q=${encodeURIComponent(q)}`)).records ?? [];
  const map = (r) => {
    const t = r.attributes?.type;
    if (t === 'Account') return { type: 'Account', id: r.Id, title: r.Name, subtitle: [r.Type, r.Industry, r.BillingCity].filter(Boolean).join(' · '), status: null };
    if (t === 'Contact') return { type: 'Contact', id: r.Id, title: r.Name, subtitle: [r.Title, r.Account?.Name].filter(Boolean).join(' · '), status: null, phone: r.Phone ?? null, email: r.Email ?? null };
    if (t === 'Opportunity') return { type: 'Opportunity', id: r.Id, title: r.Name, subtitle: [r.Account?.Name, r.CloseDate && `closes ${r.CloseDate}`].filter(Boolean).join(' · '), status: r.StageName, amount: inr(r.Amount) };
    if (t === 'Case') return { type: 'Case', id: r.Id, title: `${r.CaseNumber}: ${r.Subject}`, subtitle: [r.Account?.Name, r.Priority].filter(Boolean).join(' · '), status: r.Status };
    if (t === 'Asset') return { type: 'Asset', id: r.Id, title: r.Name, subtitle: r.SerialNumber ?? '', status: r.Status };
    if (t === 'Task') return { type: 'Task', id: r.Id, title: r.Subject, subtitle: r.ActivityDate ?? '', status: r.Status };
    return { type: t, id: r.Id, title: r.Name ?? r.Subject ?? r.Id, subtitle: '', status: null };
  };
  const RETURNING = {
    Account: 'Account(Id,Name,Type,Industry,BillingCity LIMIT 5)',
    Contact: 'Contact(Id,Name,Title,Phone,Email,Account.Name LIMIT 5)',
    Opportunity: 'Opportunity(Id,Name,StageName,Amount,CloseDate,Account.Name LIMIT 5)',
    Case: 'Case(Id,CaseNumber,Subject,Status,Priority,Account.Name LIMIT 5)',
    Asset: 'Asset(Id,Name,Status,SerialNumber LIMIT 5)',
  };

  return {
    async search(query, types) {
      const want = (types?.length ? types : Object.keys(RETURNING)).filter((t) => RETURNING[t]);
      const q = `FIND {${soslEscape(query)}} IN ALL FIELDS RETURNING ${want.map((t) => RETURNING[t]).join(', ')}`;
      const res = await call('GET', `/search?q=${encodeURIComponent(q)}`);
      let rows = (res.searchRecords ?? []).map(map);
      // Search indexing lags for brand-new records: fall back to a name match on cases.
      if (!rows.length && want.includes('Case')) {
        rows = (await soql(`SELECT Id,CaseNumber,Subject,Status,Priority,Account.Name FROM Case WHERE Subject LIKE '%${soqlEscape(query)}%' ORDER BY CreatedDate DESC LIMIT 5`)).map(map);
      }
      return rows;
    },
    async overview(accountName) {
      const acc = (await soql(`SELECT Id,Name,Type,Industry,BillingCity,Phone,Description FROM Account WHERE Name LIKE '%${soqlEscape(accountName)}%' LIMIT 1`))[0];
      if (!acc) return null;
      const [contacts, opps, cases] = await Promise.all([
        soql(`SELECT Id,Name,Title,Phone,Email FROM Contact WHERE AccountId='${acc.Id}' LIMIT 5`),
        soql(`SELECT Id,Name,StageName,Amount,CloseDate FROM Opportunity WHERE AccountId='${acc.Id}' ORDER BY CloseDate DESC LIMIT 5`),
        soql(`SELECT Id,CaseNumber,Subject,Status,Priority FROM Case WHERE AccountId='${acc.Id}' AND IsClosed=false LIMIT 5`),
      ]);
      return { account: map(acc), description: acc.Description ?? null, phone: acc.Phone ?? null,
        contacts: contacts.map(map), opportunities: opps.map(map), open_cases: cases.map(map) };
    },
    async list(kind) {
      if (kind === 'pipeline') return (await soql('SELECT Id,Name,StageName,Amount,CloseDate,Account.Name FROM Opportunity WHERE IsClosed=false ORDER BY CloseDate LIMIT 10')).map(map);
      if (kind === 'won') return (await soql('SELECT Id,Name,StageName,Amount,CloseDate,Account.Name FROM Opportunity WHERE IsWon=true ORDER BY CloseDate DESC LIMIT 10')).map(map);
      if (kind === 'open_cases') return (await soql('SELECT Id,CaseNumber,Subject,Status,Priority,Account.Name FROM Case WHERE IsClosed=false ORDER BY CreatedDate DESC LIMIT 10')).map(map);
      if (kind === 'machines') return (await soql('SELECT Id,Name,Status,SerialNumber FROM Asset ORDER BY Name LIMIT 20')).map(map);
      if (kind === 'tasks') return (await soql("SELECT Id,Subject,Status,ActivityDate FROM Task WHERE Status != 'Completed' ORDER BY ActivityDate LIMIT 10")).map(map);
      throw new Error(`unknown list ${kind}`);
    },
    async create(type, fields) {
      const r = await call('POST', `/sobjects/${type}`, fields);
      return { type, id: r.id };
    },
    async update(type, id, fields) {
      await call('PATCH', `/sobjects/${type}/${id}`, fields);
      return { type, id };
    },
    async note(target, text) {
      const rel = target.type === 'Contact' ? { WhoId: target.id } : { WhatId: target.id };
      const r = await call('POST', '/sobjects/Task', { Subject: `KamSathi voice note: ${text.slice(0, 60)}`, Description: text, Status: 'Completed', Priority: 'Normal', ...rel });
      return { type: 'Task', id: r.id };
    },
  };
}

export function servicenowOperations(call) {
  const STATE = { 1: 'New', 2: 'In Progress', 3: 'On Hold', 6: 'Resolved', 7: 'Closed', 8: 'Canceled' };
  const like = (s) => encodeURIComponent(String(s).replace(/\^/g, ' ').slice(0, 80));
  const inc = (r) => ({ type: 'incident', id: r.sys_id, title: `${r.number}: ${r.short_description}`, subtitle: r.priority ? `priority ${r.priority}` : '', status: STATE[r.state] ?? r.state });
  const comp = (r) => ({ type: 'company', id: r.sys_id, title: r.name, subtitle: [r.city, r.country].filter(Boolean).join(' · '), status: null });
  const F = 'sys_id,number,short_description,state,priority';
  return {
    async search(query) {
      const [incs, comps] = await Promise.all([
        call('GET', `/table/incident?sysparm_query=short_descriptionLIKE${like(query)}^ORnumberLIKE${like(query)}&sysparm_fields=${F}&sysparm_limit=5`),
        call('GET', `/table/core_company?sysparm_query=nameLIKE${like(query)}&sysparm_fields=sys_id,name,city,country&sysparm_limit=5`),
      ]);
      return [...(comps ?? []).map(comp), ...(incs ?? []).map(inc)];
    },
    async overview(name) {
      const c = (await call('GET', `/table/core_company?sysparm_query=nameLIKE${like(name)}&sysparm_fields=sys_id,name,city,country&sysparm_limit=1`))?.[0];
      if (!c) return null;
      const incs = await call('GET', `/table/incident?sysparm_query=company=${c.sys_id}^active=true&sysparm_fields=${F}&sysparm_limit=5`);
      return { account: comp(c), contacts: [], opportunities: [], open_cases: (incs ?? []).map(inc) };
    },
    async list(kind) {
      if (kind === 'open_cases') return ((await call('GET', `/table/incident?sysparm_query=active=true^ORDERBYDESCsys_created_on&sysparm_fields=${F}&sysparm_limit=10`)) ?? []).map(inc);
      throw new Error(`list ${kind} is not available in ServiceNow`);
    },
    async create(type, fields) { const r = await call('POST', `/table/${type}?sysparm_fields=sys_id,number`, fields); return { type, id: r.sys_id, number: r.number }; },
    async update(type, id, fields) { await call('PATCH', `/table/${type}/${id}?sysparm_fields=sys_id`, fields); return { type, id }; },
    async note(target, text) { await call('PATCH', `/table/${target.type || 'incident'}/${target.id}?sysparm_fields=sys_id`, { work_notes: `KamSathi voice note: ${text}` }); return { type: target.type, id: target.id }; },
  };
}
