import { useCallback, useEffect, useState } from 'react';
import { call, type AuditRow, type Machine, type Metrics, type Ticket, type Worker, type Workspace } from './api';
import { auth } from './firebase';
import { connectGoogle, exportToSheets, googleSession, hasGoogleLinked, scheduleRepair, sendEmail, type GoogleSession } from './google';

/** Google connection for this browser tab; every Workspace action reads it. */
export function useGoogle() {
  const [session, setSession] = useState<GoogleSession | null>(googleSession());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { const t = window.setInterval(() => setSession(googleSession()), 30_000); return () => window.clearInterval(t); }, []);
  const connect = useCallback(async () => {
    setBusy(true); setError(null);
    try { const s = await connectGoogle(); setSession(s); return s; }
    catch (e) { setError(googleError(e)); return null; }
    finally { setBusy(false); }
  }, []);
  return { session, busy, error, connect, linked: hasGoogleLinked(auth.currentUser) };
}
export type GoogleState = ReturnType<typeof useGoogle>;

function googleError(e: unknown) {
  const code = (e as { code?: string }).code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Google sign-in was closed';
  if (code === 'auth/operation-not-allowed') return 'Google sign-in is not enabled for this project yet (Firebase console → Authentication → Sign-in method → Google)';
  if (code === 'auth/credential-already-in-use') return 'That Google account is already linked to another KamSathi profile';
  if (code === 'auth/popup-blocked') return 'Allow pop-ups for this site, then try again';
  return (e as Error).message;
}

/** Runs a Workspace action, connecting Google first when needed. */
export async function withGoogle<T>(g: GoogleState, fn: () => Promise<T>): Promise<T | null> {
  if (!googleSession() && !(await g.connect())) return null;
  return fn();
}

const SERVICES = [
  { key: 'chat', name: 'Google Chat', what: 'Urgent escalations and safety tickets post to your team space the moment a worker reports them.' },
  { key: 'calendar', name: 'Google Calendar', what: 'Schedule a repair slot for any ticket and invite the technician.' },
  { key: 'sheets', name: 'Google Sheets', what: 'Export tickets, team and the action log to a new spreadsheet for shift reviews.' },
  { key: 'gmail', name: 'Gmail', what: 'Email the shift report to the plant manager from your own mailbox.' },
] as const;

export function WorkspacePanel({ token, google, canEdit }: { token: string; google: GoogleState; canEdit: boolean }) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [hook, setHook] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { call<Workspace>(token, '/v1/company/workspace').then(setWs).catch((e) => setMsg({ ok: false, text: (e as Error).message })); }, [token]);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: ok }); load(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const save = () => run(async () => { await call(token, '/v1/company/workspace', { method: 'PUT', body: JSON.stringify({ google_chat_webhook: hook.trim() }) }); setHook(''); }, 'Google Chat space connected');
  const disconnect = () => run(() => call(token, '/v1/company/workspace', { method: 'PUT', body: JSON.stringify({ google_chat_webhook: null }) }), 'Google Chat space disconnected');
  const test = () => run(() => call(token, '/v1/company/workspace/test', { method: 'POST' }), 'Test message sent. Check your Chat space');

  const status = (key: string) => key === 'chat' ? ws?.chat_connected : !!google.session;

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <div>
            <h3>Google account</h3>
            <p className="muted">Calendar, Sheets and Gmail run with your own Google sign-in. The access stays in this browser tab and is never stored on the KamSathi server.</p>
          </div>
          {google.session
            ? <span className="pill ok">Connected · {google.session.email}</span>
            : <button className="btn" onClick={google.connect} disabled={google.busy}><GoogleG /> {google.busy ? 'Opening Google…' : google.linked ? 'Reconnect Google' : 'Connect Google Workspace'}</button>}
        </div>
        {google.error && <p className="error">{google.error}</p>}
      </section>

      <div className="tiles">
        {SERVICES.map((s) => (
          <section key={s.key} className="tile">
            <div className="tile-head"><span className={`svc svc-${s.key}`} aria-hidden /> <strong>{s.name}</strong>
              <span className={`pill ${status(s.key) ? 'ok' : ''}`}>{status(s.key) ? 'Ready' : 'Not connected'}</span></div>
            <p className="muted">{s.what}</p>
          </section>
        ))}
      </div>

      <section className="card">
        <h3>Google Chat alerts</h3>
        {ws?.chat_connected ? (
          <>
            <p>Posting to <code>{ws.chat_space}</code>{ws.chat_source === 'server' && <span className="muted"> (set on the server)</span>}</p>
            <div className="row gap">
              <button className="btn ghost" onClick={test} disabled={busy || !canEdit}>Send test message</button>
              {ws.chat_source === 'company' && <button className="btn ghost danger" onClick={disconnect} disabled={busy || !canEdit}>Disconnect</button>}
            </div>
          </>
        ) : (
          <>
            <p className="muted">In Google Chat open your team space → <b>Apps &amp; integrations</b> → <b>Webhooks</b> → add one named KamSathi, then paste its URL here.</p>
            <div className="row gap">
              <input className="input grow" value={hook} onChange={(e) => setHook(e.target.value)} placeholder="https://chat.googleapis.com/v1/spaces/…/messages?key=…" disabled={!canEdit} />
              <button className="btn" onClick={save} disabled={busy || !hook.trim() || !canEdit}>Connect</button>
            </div>
          </>
        )}
        {!canEdit && <p className="muted small">Only supervisors can change integrations.</p>}
        {msg && <p className={msg.ok ? 'okmsg' : 'error'}>{msg.text}</p>}
      </section>
    </div>
  );
}

/** Calendar: pick a time and (optionally) a technician to invite. */
export function ScheduleDialog({ ticket, machine, google, onClose }: { ticket: Ticket; machine: string; google: GoogleState; onClose: () => void }) {
  const next = new Date(); next.setMinutes(0, 0, 0); next.setHours(next.getHours() + 1);
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  const [when, setWhen] = useState(local(next));
  const [minutes, setMinutes] = useState(60);
  const [who, setWho] = useState('');
  const [state, setState] = useState<{ busy?: boolean; link?: string; error?: string }>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      const ev = await withGoogle(google, () => scheduleRepair({
        title: `Repair ${ticket.id}: ${machine}`,
        details: `${ticket.description}\n\nPriority: ${ticket.priority}${ticket.recurring ? `\nRecurring fault, linked to ${ticket.linked_ticket_ids.join(', ')}` : ''}\nReported by ${ticket.worker_id} via KamSathi`,
        start: new Date(when), minutes, attendee: who.trim() || null,
      }));
      setState(ev ? { link: ev.htmlLink } : {});
    } catch (err) { setState({ error: (err as Error).message }); }
  };
  return (
    <Dialog title={`Schedule repair · ${ticket.id}`} onClose={onClose}>
      {state.link ? (
        <>
          <p className="okmsg">Added to your Google Calendar{who ? ` and invited ${who}` : ''}.</p>
          <div className="row gap"><a className="btn" href={state.link} target="_blank" rel="noreferrer">Open in Calendar</a><button className="btn ghost" onClick={onClose}>Close</button></div>
        </>
      ) : (
        <form onSubmit={submit} className="stack">
          <p className="muted">{machine} · {ticket.description}</p>
          <label>Start<input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required /></label>
          <label>Duration
            <select className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[30, 60, 90, 120, 240].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
            </select>
          </label>
          <label>Invite technician (email, optional)<input className="input" type="email" value={who} onChange={(e) => setWho(e.target.value)} placeholder="name@company.com" /></label>
          {state.error && <p className="error">{state.error}</p>}
          <div className="row gap"><button className="btn" type="submit" disabled={state.busy}><GoogleG /> {state.busy ? 'Adding…' : 'Add to Google Calendar'}</button>
            <button type="button" className="btn ghost" onClick={onClose}>Cancel</button></div>
        </form>
      )}
    </Dialog>
  );
}

const fmt = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export async function exportReport(g: GoogleState, d: { tickets: Ticket[]; workers: Worker[]; audit: AuditRow[]; machines: Machine[] }) {
  const name = Object.fromEntries(d.machines.map((m) => [m.id, m.name]));
  return withGoogle(g, () => exportToSheets(`KamSathi report · ${new Date().toLocaleDateString()}`, [
    { name: 'Tickets', rows: [['Ticket', 'Machine', 'Description', 'Priority', 'Status', 'Recurring', 'Linked', 'Language', 'Reported by', 'Created', 'Updated'],
      ...d.tickets.map((t) => [t.id, name[t.machine_id] ?? t.machine_id, t.description, t.priority, t.status, t.recurring ? 'yes' : 'no', t.linked_ticket_ids.join(', '), t.language, t.worker_id, fmt(t.created_at), fmt(t.updated_at)])] },
    { name: 'Team', rows: [['ID', 'Name', 'Role', 'Department', 'Shift', 'Language', 'Status'],
      ...d.workers.map((w) => [w.id, w.name, w.role, w.department, w.shift_id, w.preferred_language, w.status])] },
    { name: 'Actions', rows: [['Time', 'Worker', 'Via', 'Action', 'Outcome', 'Language', 'Latency (ms)'],
      ...d.audit.map((a) => [fmt(a.at), a.worker_id, a.actor, a.action, a.outcome, a.language, a.latency_ms])] },
  ]));
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function shiftReportHtml(company: string, m: Metrics | null, open: Ticket[], machineName: Record<string, string>) {
  const kpi = (l: string, v: unknown) => `<td style="padding:12px 16px;border:1px solid #E6E1DB"><div style="font-size:22px;font-weight:600;color:#26221F">${esc(v)}</div><div style="color:#756D65;font-size:12px">${esc(l)}</div></td>`;
  return `<div style="font-family:'DM Sans',Arial,sans-serif;color:#26221F;max-width:640px">
<h2 style="margin:0 0 4px">Shift report · ${esc(company)}</h2><p style="color:#756D65;margin:0 0 16px">${esc(new Date().toLocaleString())} · from KamSathi</p>
<table style="border-collapse:collapse;margin-bottom:20px"><tr>${kpi('Voice sessions', m?.sessions ?? 0)}${kpi('Actions done by voice', m?.actions_completed ?? 0)}${kpi('Recurring faults linked', m?.recurring_tickets ?? 0)}${kpi('Avg. time to ticket', m?.avg_seconds_to_ticket != null ? `${m.avg_seconds_to_ticket}s` : '-')}</tr></table>
<h3 style="margin:0 0 8px">Open tickets (${open.length})</h3>
${open.length ? `<table style="border-collapse:collapse;width:100%;font-size:14px">${open.map((t) => `<tr><td style="padding:8px;border-bottom:1px solid #E6E1DB;color:#C94A14;font-weight:600">${esc(t.id)}</td><td style="padding:8px;border-bottom:1px solid #E6E1DB">${esc(machineName[t.machine_id] ?? t.machine_id)}<br><span style="color:#756D65">${esc(t.description)}</span></td><td style="padding:8px;border-bottom:1px solid #E6E1DB">${esc(t.priority)} · ${esc(t.status.replace('_', ' '))}</td></tr>`).join('')}</table>` : '<p>No open tickets. 🎉</p>'}
</div>`;
}

export function EmailDialog({ google, subject, html, onClose }: { google: GoogleState; subject: string; html: string; onClose: () => void }) {
  const [to, setTo] = useState('');
  const [state, setState] = useState<{ busy?: boolean; sent?: boolean; error?: string }>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setState({ busy: true });
    try { const r = await withGoogle(google, () => sendEmail({ to: to.trim(), subject, html })); setState(r ? { sent: true } : {}); }
    catch (err) { setState({ error: (err as Error).message }); }
  };
  return (
    <Dialog title="Email shift report" onClose={onClose}>
      {state.sent ? (
        <><p className="okmsg">Gmail accepted the report for {to}. It will also appear in your Sent folder.</p><button className="btn ghost" onClick={onClose}>Close</button></>
      ) : (
        <form onSubmit={submit} className="stack">
          <label>To<input className="input" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="plant.manager@company.com" required autoFocus /></label>
          <div className="preview" dangerouslySetInnerHTML={{ __html: html }} />
          {state.error && <p className="error">{state.error}</p>}
          <div className="row gap"><button className="btn" type="submit" disabled={state.busy}><GoogleG /> {state.busy ? 'Sending…' : 'Send with Gmail'}</button>
            <button type="button" className="btn ghost" onClick={onClose}>Cancel</button></div>
        </form>
      )}
    </Dialog>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </div>
    </div>
  );
}

export const GoogleG = () => (
  <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" /><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z" /></svg>
);
