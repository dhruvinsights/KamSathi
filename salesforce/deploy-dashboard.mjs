/**
 * Deploys the "KamSathi Operations" dashboard (Metadata API) over the reports that
 * setup-production.mjs creates in the KamSathi report folder.
 *
 *   node --env-file=services/ops-api/.env salesforce/deploy-dashboard.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.SALESFORCE_INSTANCE_URL.replace(/\/$/, '');
const tok = await (await fetch(`${base}/services/oauth2/token`, {
  method: 'POST',
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env.SALESFORCE_CLIENT_ID, client_secret: process.env.SALESFORCE_CLIENT_SECRET }),
})).json();
const auth = { authorization: `Bearer ${tok.access_token}` };
const q = async (soql) => (await (await fetch(`${base}/services/data/v62.0/query?q=${encodeURIComponent(soql)}`, { headers: auth })).json()).records;
const me = await (await fetch(`${base}/services/oauth2/userinfo`, { headers: auth })).json();

const reports = Object.fromEntries((await q("SELECT Name, DeveloperName FROM Report WHERE FolderName='KamSathi'")).map((r) => [r.Name, `KamSathi/${r.DeveloperName}`]));
const need = (name) => { if (!reports[name]) throw new Error(`Missing report "${name}": run setup-production.mjs first`); return reports[name]; };

const comp = ({ col, row, w, h, type, header, report, footer }) => `
    <dashboardGridComponents>
      <colSpan>${w}</colSpan><columnIndex>${col}</columnIndex>
      <dashboardComponent>
        <autoselectColumnsFromReport>true</autoselectColumnsFromReport>
        <chartAxisRange>Auto</chartAxisRange>
        <componentType>${type}</componentType>
        <displayUnits>Integer</displayUnits>
        ${footer ? `<footer>${footer}</footer>` : ''}
        <header>${header}</header>
        <legendPosition>Right</legendPosition>
        <report>${report}</report>
        <showPercentage>false</showPercentage>
        <showValues>true</showValues>
        <sortBy>RowValueDescending</sortBy>
        ${type === 'Donut' ? '<showTotal>true</showTotal>' : ''}
        <useReportChart>false</useReportChart>
      </dashboardComponent>
      <rowIndex>${row}</rowIndex><rowSpan>${h}</rowSpan>
    </dashboardGridComponents>`;

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Dashboard xmlns="http://soap.sforce.com/2006/04/metadata">
  <backgroundEndColor>#FFFFFF</backgroundEndColor>
  <backgroundFadeDirection>Diagonal</backgroundFadeDirection>
  <backgroundStartColor>#FFFFFF</backgroundStartColor>
  <chartTheme>light</chartTheme>
  <colorPalette>unity</colorPalette>
  <dashboardChartTheme>light</dashboardChartTheme>
  <dashboardColorPalette>unity</dashboardColorPalette>
  <dashboardGridLayout>${[
    comp({ col: 0, row: 0, w: 4, h: 8, type: 'Donut', header: 'Voice cases by status', report: need('KamSathi cases by status') }),
    comp({ col: 4, row: 0, w: 4, h: 8, type: 'Donut', header: 'Voice cases by priority', report: need('KamSathi cases by priority') }),
    comp({ col: 8, row: 0, w: 4, h: 8, type: 'Column', header: 'Languages workers spoke', report: need('KamSathi cases by spoken language') }),
    comp({ col: 0, row: 8, w: 6, h: 8, type: 'Bar', header: 'Voice cases by machine', report: need('KamSathi cases by machine') }),
    comp({ col: 6, row: 8, w: 6, h: 8, type: 'Bar', header: 'Recurring faults by machine', report: need('KamSathi recurring faults'),
      footer: 'Same fault on the same machine within 7 days' }),
  ].join('')}
    <numberOfColumns>12</numberOfColumns>
    <rowHeight>36</rowHeight>
  </dashboardGridLayout>
  <dashboardType>SpecifiedUser</dashboardType>
  <description>Live view of maintenance reported by voice through KamSathi: status, priority, machines, recurring faults and spoken languages.</description>
  <isGridLayout>true</isGridLayout>
  <runningUser>${me.preferred_username}</runningUser>
  <textColor>#000000</textColor>
  <title>KamSathi Operations</title>
  <titleColor>#000000</titleColor>
  <titleSize>12</titleSize>
</Dashboard>
`;

const dir = mkdtempSync(join(tmpdir(), 'ks-dash-'));
mkdirSync(join(dir, 'pkg/dashboards/KamSathi_Dashboards'), { recursive: true });
writeFileSync(join(dir, 'pkg/dashboards/KamSathi_Dashboards/KamSathi_Operations.dashboard'), xml);
writeFileSync(join(dir, 'pkg/package.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<Package xmlns="http://soap.sforce.com/2006/04/metadata">
  <types><members>KamSathi_Dashboards/KamSathi_Operations</members><name>Dashboard</name></types>
  <version>62.0</version>
</Package>
`);
execFileSync('zip', ['-qr', '../pkg.zip', '.'], { cwd: join(dir, 'pkg') });
const zip = readFileSync(join(dir, 'pkg.zip')).toString('base64');

const soap = async (body) => {
  const r = await fetch(`${base}/services/Soap/m/62.0`, {
    method: 'POST', headers: { 'content-type': 'text/xml', SOAPAction: '""' },
    body: `<?xml version="1.0" encoding="utf-8"?><env:Envelope xmlns:env="http://schemas.xmlsoap.org/soap/envelope/" xmlns:m="http://soap.sforce.com/2006/04/metadata"><env:Header><m:SessionHeader><m:sessionId>${tok.access_token}</m:sessionId></m:SessionHeader></env:Header><env:Body>${body}</env:Body></env:Envelope>`,
  });
  return r.text();
};
const started = await soap(`<m:deploy><m:ZipFile>${zip}</m:ZipFile><m:DeployOptions><m:rollbackOnError>true</m:rollbackOnError><m:singlePackage>true</m:singlePackage></m:DeployOptions></m:deploy>`);
const id = /<id>([^<]+)<\/id>/.exec(started)?.[1];
if (!id) throw new Error(`deploy did not start: ${started.slice(0, 600)}`);
for (let i = 0; i < 40; i++) {
  await new Promise((r) => setTimeout(r, 2000));
  const st = await soap(`<m:checkDeployStatus><m:asyncProcessId>${id}</m:asyncProcessId><m:includeDetails>true</m:includeDetails></m:checkDeployStatus>`);
  if (/<done>true<\/done>/.test(st)) {
    const ok = /<success>true<\/success>/.test(st);
    const problems = [...st.matchAll(/<problem>([^<]+)<\/problem>/g)].map((m) => m[1]);
    console.log(ok ? 'Dashboard "KamSathi Operations" deployed.' : `Deploy failed: ${problems.join(' | ') || st.slice(0, 800)}`);
    process.exit(ok ? 0 : 1);
  }
}
console.log('Deploy still running; check Setup → Deployment Status.');
