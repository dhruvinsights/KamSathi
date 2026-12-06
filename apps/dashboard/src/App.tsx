import { useCallback, useEffect, useMemo, useState } from 'react';
import { createUserWithEmailAndPassword, onIdTokenChanged, signInWithCustomToken, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { auth } from './firebase';
import { call, setDemo, OPS_URL, type AuditRow, type Ticket, type Worker } from './api';
import { usePortalData, type PortalState as PortalData } from './data';
import { forgetGoogle, signInWithGoogle } from './google';
import { KnowledgeView } from './knowledge';
import { PLANS, Upgrade } from './upgrade';
import { ComplaintsView, HrView } from './people';
import { EmailDialog, exportReport, GoogleG, ScheduleDialog, shiftReportHtml, useGoogle, WorkspacePanel } from './workspace';

const ACTION_LABEL: Record<string, string> = {
  get_worker_context: 'Loaded worker context', search_workplace_policy: 'Searched SOPs', get_machine_status: 'Checked machine status',
  find_previous_incidents: 'Searched incident history', create_maintenance_ticket: 'Maintenance ticket', get_ticket_status: 'Checked ticket status',
  request_machine_reassignment: 'Reassignment request', notify_supervisor: 'Supervisor escalation', resolve_machine: 'Resolved machine name',
  update_ticket_status: 'Ticket status updated', decide_reassignment: 'Reassignment decision', decide_signup: 'Signup decision',
  session_started: 'Voice session started', session_ended: 'Voice session ended', language_switched: 'Language switched',
  emergency_detected: 'EMERGENCY detected', set_crm_provider: 'CRM changed', set_workspace_chat: 'Google Chat settings changed',
  get_my_hr_info: 'Checked leave and salary', apply_leave: 'Leave applied', raise_hr_request: 'HR request raised', decide_hr_request: 'HR request decided',
  file_complaint: 'Complaint filed', update_complaint: 'Complaint updated', get_my_requests: 'Checked own requests',
  add_knowledge: 'Knowledge added', remove_knowledge: 'Knowledge removed', update_company_profile: 'Company profile updated',
};
const NEXT_STATUS: Record<string, string | undefined> = { open: 'in_progress', assigned: 'in_progress', in_progress: 'resolved' };
const LANG: Record<string, string> = { hi: 'Hindi', en: 'English', hinglish: 'Hinglish', mr: 'Marathi', ta: 'Tamil', te: 'Telugu', bn: 'Bengali', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi', or: 'Odia', ur: 'Urdu', as: 'Assamese', brx: 'Bodo', doi: 'Dogri', ks: 'Kashmiri', kok: 'Konkani', mai: 'Maithili', mni: 'Manipuri', ne: 'Nepali', sa: 'Sanskrit', sat: 'Santali', sd: 'Sindhi', ar: 'Arabic', de: 'German', es: 'Spanish', fr: 'French', id: 'Indonesian', it: 'Italian', ja: 'Japanese', ko: 'Korean', nl: 'Dutch', pl: 'Polish', pt: 'Portuguese', ru: 'Russian', th: 'Thai', tr: 'Turkish', vi: 'Vietnamese', zh: 'Chinese' };
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(iso).toLocaleDateString();
};
const OPEN = (t: Ticket) => !['resolved', 'closed'].includes(t.status);

type Me = { id: string; name: string; role: string };

export function App() {
  // Firebase keeps the supervisor signed in and refreshes the ID token.
  const [user, setUser] = useState<{ token: string; u: User } | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Explore mode: no account (guest) or an account without a company workspace yet (explore).
  const [guest, setGuest] = useState(false);
  const [explore, setExplore] = useState(false);
  const [plans, setPlans] = useState(false);
  useEffect(() => onIdTokenChanged(auth, async (u) => setUser(u ? { token: await u.getIdToken(), u } : null)), []);
  // Judges arrive from their guide with #judge and are signed in as the judge supervisor without seeing a password.
  useEffect(() => {
    if (location.hash !== '#judge') return;
    history.replaceState(null, '', location.pathname);
    fetch(`${OPS_URL}/v1/auth/judge-portal`, { method: 'POST' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('unavailable'))))
      .then((d: { token: string }) => signInWithCustomToken(auth, d.token))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!user) { setMe(null); return; }
    call<{ worker: Me }>(user.token, '/v1/auth/session').then((r) => {
      if (r.worker.role === 'operator') { setErr('This portal is for supervisors and technicians.'); signOut(auth); return; }
      setMe(r.worker); setErr(null);
    }).catch((e) => {
      const code = (e as { code?: string }).code;
      if (code === 'not_registered') { setExplore(true); setErr(null); return; } // signed up, no company yet: explore the sample plant
      setErr((e as Error).message || 'Could not reach KamSathi. Check your connection and try again.');
      signOut(auth);
    });
  }, [user?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  const logout = useCallback(() => { forgetGoogle(); setGuest(false); setExplore(false); setDemo(false); signOut(auth).catch(() => {}); }, []);
  if (guest || explore) {
    setDemo(true);
    const who = user?.u.displayName || user?.u.email || 'Guest';
    return (
      <>
        <div className="demo-bar">
          <span><b>Explore mode</b> · a sample plant with real-looking data. Look around freely; actions unlock when your company goes live.</span>
          <button type="button" className="btn small" onClick={() => setPlans(true)}>See plans</button>
          <button type="button" className="btn ghost small" onClick={logout}>{user ? 'Sign out' : 'Exit'}</button>
        </div>
        <Portal token="demo" me={{ id: 'demo', name: who, role: 'supervisor' }} onLogout={logout} />
        <Upgrade email={user?.u.email} open={plans} onClose={() => setPlans(false)} />
      </>
    );
  }
  if (user === undefined || (user && !me && !err)) return <div className="center muted">Loading…</div>;
  if (!user || !me) return <Login initialError={err} onExplore={() => setGuest(true)} />;
  return <Portal token={user.token} me={me} onLogout={logout} />;
}

function Login({ initialError, onExplore }: { initialError: string | null; onExplore: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  useEffect(() => setErr(initialError), [initialError]);
  const reset = async () => {
    setNote(null);
    if (!email.trim().includes('@')) { setErr('Type your email above, then tap Forgot password.'); return; }
    try { await sendPasswordResetEmail(auth, email.trim()); setErr(null); setNote(`If ${email.trim()} has an account, a reset link is on its way. Check your inbox and spam.`); }
    catch { setErr('Could not send the reset email. Check the address and try again.'); }
  };
  const go = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr(null);
    try { await fn(); } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      setErr(code === 'auth/email-already-in-use' ? 'This email already has an account. Sign in instead.'
        : code === 'auth/weak-password' ? 'Use a stronger password (at least 8 characters).'
        : code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' ? 'Wrong email or password'
        : code === 'auth/too-many-requests' ? 'Too many attempts. Wait a minute, or reset your password.'
        : code === 'auth/popup-blocked' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.'
        : code === 'auth/network-request-failed' ? 'No connection. Check your internet and try again.'
        : code === 'auth/operation-not-allowed' ? 'Google sign-in is not enabled yet. Use email and password.'
        : code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' ? null : (e as Error).message);
    } finally { setBusy(false); }
  };
  return (
    <div className="login-page">
      <aside className="login-intro">
        <Brand />
        <h2>The control room for your frontline.</h2>
        <p>Workers speak to KamSathi in their own language. Everything they report lands here, live: machine tickets, leave and HR requests, anonymous complaints and SOS alerts, already written to Salesforce and ServiceNow.</p>
        <ul>
          <li>Live tickets by line, machine and spoken language</li>
          <li>Approve leave and sign-ups in one click</li>
          <li>Every voice action audited, with outcome and latency</li>
          <li>Your SOPs and documents become Sathi's answers</li>
        </ul>
        <button type="button" className="btn wide light" onClick={onExplore}>Explore the dashboard, no account needed</button>
        <p className="login-price">Plans from <b>{PLANS[1].price}</b> per worker per month. Free 30-day pilot.</p>
      </aside>
      <form className="login" onSubmit={(e) => {
        e.preventDefault();
        if (create && password.length < 8) { setErr('Use at least 8 characters for the password.'); return; }
        go(() => (create ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, email.trim(), password));
      }}>
        <h1>{create ? 'Create your account' : 'Admin portal'}</h1>
        <p className="muted">{create ? 'Free. Explore the full dashboard with a sample plant, then go live when you are ready.' : 'Tickets, approvals, team and integrations for your plant.'}</p>
        <button type="button" className="btn ghost wide" onClick={() => go(signInWithGoogle)} disabled={busy}><GoogleG /> Continue with Google</button>
        <div className="or"><span>or</span></div>
        <label>Email<input className="input" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" placeholder="you@company.com" autoFocus /></label>
        <label>Password<input className="input" value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete={create ? 'new-password' : 'current-password'} /></label>
        <button type="submit" className="btn wide" disabled={busy}>{busy ? 'Please wait…' : create ? 'Create account' : 'Sign in'}</button>
        <div className="login-links">
          {!create && <button type="button" className="linkbtn" onClick={reset}>Forgot password?</button>}
          <button type="button" className="linkbtn" onClick={() => { setCreate((c) => !c); setErr(null); setNote(null); }}>{create ? 'I already have an account' : 'New here? Create an account'}</button>
        </div>
        {err && <p className="error">{err}</p>}
        {note && <p className="ok-note">{note}</p>}
        <p className="muted small">For supervisors and admins. Workers use the KamSathi app.</p>
      </form>
    </div>
  );
}

const Brand = () => (
  <div className="brand"><span className="mark" aria-hidden>K</span>KamSathi</div>
);

type View = 'overview' | 'tickets' | 'approvals' | 'hr' | 'complaints' | 'team' | 'knowledge' | 'activity' | 'integrations';
const NAV: { id: View; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: '◎' }, { id: 'tickets', label: 'Tickets', icon: '▤' },
  { id: 'approvals', label: 'Approvals', icon: '✓' }, { id: 'hr', label: 'HR requests', icon: '☷' },
  { id: 'complaints', label: 'Complaints', icon: '!' }, { id: 'team', label: 'Team', icon: '☺' },
  { id: 'knowledge', label: 'Knowledge base', icon: '❏' }, { id: 'activity', label: 'Voice activity', icon: '≋' },
  { id: 'integrations', label: 'Integrations', icon: '⚙' },
];

function Portal({ token, me, onLogout }: { token: string; me: Me; onLogout: () => void }) {
  const d = usePortalData(token, onLogout);
  const google = useGoogle();
  const [view, setView] = useState<View>(() => (location.hash.slice(1) as View) || 'overview');
  const [schedule, setSchedule] = useState<Ticket | null>(null);
  const [email, setEmail] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string; link?: string } | null>(null);
  const [site, setSite] = useState('your plant');
  useEffect(() => { call<{ company: { name: string } | null }>(token, '/v1/company/workspace').then((r) => r.company && setSite(r.company.name)).catch(() => {}); }, [token]);
  useEffect(() => { history.replaceState(null, '', `#${view}`); }, [view]);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 7000); return () => window.clearTimeout(t); }, [toast]);

  const machineName = useMemo(() => Object.fromEntries(d.machines.map((m) => [m.id, m.name])), [d.machines]);
  const workerName = useMemo(() => Object.fromEntries(d.workers.map((w) => [w.id, w.name])), [d.workers]);
  const open = d.tickets.filter(OPEN);
  const pending = d.reassign.filter((r) => r.status === 'pending_supervisor');
  const badge: Partial<Record<View, number>> = {
    tickets: open.length, approvals: pending.length + d.signups.length,
    hr: d.hr.filter((r) => r.status === 'pending').length, complaints: d.complaints.filter((c) => !['resolved', 'closed'].includes(c.status)).length,
  };

  const advance = async (t: Ticket) => {
    const next = NEXT_STATUS[t.status]; if (!next) return;
    await call(token, `/v1/tickets/${t.id}`, { method: 'PATCH', body: JSON.stringify({ status: next, note: next === 'resolved' ? 'Fixed and verified by supervisor' : 'Technician working on it' }) });
    d.reload();
  };
  const sheets = async () => {
    try { const url = await exportReport(google, d); if (url) setToast({ ok: true, text: 'Report exported to Google Sheets', link: url }); }
    catch (e) { setToast({ ok: false, text: (e as Error).message }); }
  };

  return (
    <div className="shell">
      <aside className="side">
        <Brand />
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={`nav ${view === n.id ? 'on' : ''}`} onClick={() => setView(n.id)} aria-current={view === n.id ? 'page' : undefined}>
              <span className="ni" aria-hidden>{n.icon}</span>{n.label}{!!badge[n.id] && <span className="nb">{badge[n.id]}</span>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="gem"><span className="gem-dot" aria-hidden />Gemini Live</div>
          <div className="who"><span className="avatar">{me.name[0]}</span><div><b>{me.name}</b><span className="muted small">{me.role}</span></div></div>
          <button className="btn ghost wide" onClick={onLogout}>Sign out</button>
        </div>
      </aside>

      <main className="main">
        <header className="top">
          <div>
            <h1>{NAV.find((n) => n.id === view)!.label}</h1>
            <p className="muted">{d.workers.length ? `${d.workers.length} people · ` : ''}{d.machines.length} machines · Shift A</p>
          </div>
          <div className="row gap">
            <span className={`live ${d.live ? 'on' : ''}`}>{d.live ? '● Live' : '○ Reconnecting'}</span>
            <button className="btn ghost" onClick={sheets}><GoogleG /> Export to Sheets</button>
            <button className="btn" onClick={() => setEmail(true)}>Email shift report</button>
          </div>
        </header>

        {view === 'overview' && <Overview d={d} open={open} pendingCount={pending.length + d.signups.length} machineName={machineName} workerName={workerName} go={setView} onSchedule={setSchedule} onAdvance={advance} />}
        {view === 'tickets' && <Tickets tickets={d.tickets} flash={d.flash} machineName={machineName} workerName={workerName} onSchedule={setSchedule} onAdvance={advance} />}
        {view === 'approvals' && <Approvals token={token} d={d} machineName={machineName} workerName={workerName} />}
        {view === 'hr' && <HrView token={token} rows={d.hr} reload={d.reload} canEdit={me.role === 'supervisor'} />}
        {view === 'complaints' && <ComplaintsView token={token} rows={d.complaints} reload={d.reload} canEdit={me.role === 'supervisor'} />}
        {view === 'knowledge' && <KnowledgeView token={token} canEdit={me.role === 'supervisor'} />}
        {view === 'team' && <Team workers={d.workers} tickets={d.tickets} />}
        {view === 'activity' && <Activity audit={d.audit} workerName={workerName} />}
        {view === 'integrations' && <div className="stack"><CrmPanel token={token} canEdit={me.role === 'supervisor'} /><WorkspacePanel token={token} google={google} canEdit={me.role === 'supervisor'} /></div>}
      </main>

      {schedule && <ScheduleDialog ticket={schedule} machine={machineName[schedule.machine_id] ?? schedule.machine_id} google={google} onClose={() => setSchedule(null)} />}
      {email && <EmailDialog google={google} subject={`KamSathi shift report · ${new Date().toLocaleDateString()}`}
        html={shiftReportHtml(site, d.metrics, open, machineName)} onClose={() => setEmail(false)} />}
      {toast && <div className={`toast ${toast.ok ? '' : 'bad'}`} role="status">{toast.text}{toast.link && <> · <a href={toast.link} target="_blank" rel="noreferrer">Open</a></>}</div>}
      {google.error && !toast && <div className="toast bad" role="status">{google.error}</div>}
    </div>
  );
}

type ViewProps = { machineName: Record<string, string>; workerName: Record<string, string> };

function Overview({ d, open, pendingCount, machineName, workerName, go, onSchedule, onAdvance }: ViewProps & {
  d: PortalData; open: Ticket[]; pendingCount: number; go: (v: View) => void; onSchedule: (t: Ticket) => void; onAdvance: (t: Ticket) => void;
}) {
  const m = d.metrics;
  const urgent = open.filter((t) => t.priority === 'critical' || t.priority === 'high');
  const langs = m?.voice_tickets_by_language ?? [];
  const maxLang = Math.max(1, ...langs.map((l) => l.n));
  return (
    <div className="stack">
      <section className="kpis">
        <Kpi label="Voice sessions" value={m?.sessions ?? 0} />
        <Kpi label="Actions done by voice" value={m?.actions_completed ?? 0} />
        <Kpi label="Avg. time to ticket" value={m?.avg_seconds_to_ticket != null ? `${m.avg_seconds_to_ticket}s` : '—'} />
        <Kpi label="Recurring faults linked" value={m?.recurring_tickets ?? 0} />
        <Kpi label="Unconfirmed actions blocked" value={m?.unconfirmed_actions_blocked ?? 0} tone="ok" />
      </section>

      <div className="grid2">
        <section className="card">
          <div className="card-head"><h3>Needs attention</h3><button className="link" onClick={() => go('tickets')}>All tickets →</button></div>
          {urgent.length === 0 && pendingCount === 0 && <p className="muted">All clear. Nothing urgent right now.</p>}
          {pendingCount > 0 && <button className="attention" onClick={() => go('approvals')}><b>{pendingCount}</b> waiting for your approval</button>}
          {d.hr.some((r) => r.status === 'pending') && <button className="attention" onClick={() => go('hr')}><b>{d.hr.filter((r) => r.status === 'pending').length}</b> HR request{d.hr.filter((r) => r.status === 'pending').length === 1 ? '' : 's'} to decide</button>}
          {d.complaints.some((c) => c.status === 'submitted') && <button className="attention" onClick={() => go('complaints')}><b>{d.complaints.filter((c) => c.status === 'submitted').length}</b> new complaint{d.complaints.filter((c) => c.status === 'submitted').length === 1 ? '' : 's'}</button>}
          {urgent.map((t) => <TicketCard key={t.id} t={t} flash={d.flash === t.id} machineName={machineName} workerName={workerName} onSchedule={onSchedule} onAdvance={onAdvance} />)}
        </section>
        <section className="card">
          <div className="card-head"><h3>Live voice activity</h3><button className="link" onClick={() => go('activity')}>Everything →</button></div>
          <Timeline audit={d.audit.slice(0, 8)} workerName={workerName} compact />
        </section>
      </div>

      <div className="grid2">
        <section className="card">
          <h3>Machines</h3>
          <div className="machines">
            {d.machines.map((mc) => (
              <div key={mc.id} className={`mchip m-${mc.status}`} title={mc.assigned_worker_id ? workerName[mc.assigned_worker_id] ?? mc.assigned_worker_id : 'Unstaffed'}>
                <span>{mc.name}</span><b>{mc.status.replace('_', ' ')}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <h3>Tickets by spoken language</h3>
          {langs.length === 0 && <p className="muted">No voice tickets yet.</p>}
          <div className="bars">
            {langs.map((l) => (
              <div key={l.language} className="bar-row"><span>{LANG[l.language] ?? l.language}</span>
                <div className="bar"><i style={{ width: `${(l.n / maxLang) * 100}%` }} /></div><b>{l.n}</b></div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function TicketCard({ t, flash, machineName, workerName, onSchedule, onAdvance }: ViewProps & { t: Ticket; flash: boolean; onSchedule: (t: Ticket) => void; onAdvance: (t: Ticket) => void }) {
  return (
    <article className={`ticket ${flash ? 'flash' : ''}`}>
      <div className="row between"><span><b className="tid">{t.id}</b> · {machineName[t.machine_id] ?? t.machine_id}</span><Status s={t.status} /></div>
      <p>{t.description}</p>
      <div className="row between wrap">
        <div className="tags">
          <span className={`tag p-${t.priority}`}>{t.priority}</span>
          {t.recurring && <span className="tag recurring">recurring · {t.linked_ticket_ids.join(', ')}</span>}
          {(t.report_count ?? 1) > 1 && <span className="tag recurring">reported {t.report_count}×</span>}
          {t.language && <span className="tag">{LANG[t.language] ?? t.language}</span>}
          <span className="tag plain">{workerName[t.worker_id] ?? t.worker_id} · {ago(t.created_at)}</span>
        </div>
        <TicketActions t={t} onSchedule={onSchedule} onAdvance={onAdvance} />
      </div>
    </article>
  );
}

function TicketActions({ t, onSchedule, onAdvance }: { t: Ticket; onSchedule: (t: Ticket) => void; onAdvance: (t: Ticket) => void }) {
  if (!OPEN(t)) return null;
  return (
    <div className="row gap-s">
      <button className="btn ghost sm" onClick={() => onSchedule(t)} title="Add a repair slot to Google Calendar"><GoogleG /> Schedule</button>
      {NEXT_STATUS[t.status] && <button className="btn sm" onClick={() => onAdvance(t)}>Mark {NEXT_STATUS[t.status]!.replace('_', ' ')}</button>}
    </div>
  );
}

const Status = ({ s }: { s: string }) => <span className={`pill s-${s}`}>{s.replace('_', ' ')}</span>;

function Tickets({ tickets, flash, machineName, workerName, onSchedule, onAdvance }: ViewProps & { tickets: Ticket[]; flash: string | null; onSchedule: (t: Ticket) => void; onAdvance: (t: Ticket) => void }) {
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [q, setQ] = useState('');
  const rows = tickets
    .filter((t) => filter === 'all' || (filter === 'open' ? OPEN(t) : !OPEN(t)))
    .filter((t) => !q || `${t.id} ${t.description} ${machineName[t.machine_id] ?? ''} ${workerName[t.worker_id] ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="card">
      <div className="row between wrap gap">
        <div className="seg">{(['open', 'resolved', 'all'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
        <input className="input search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tickets, machines, people" />
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Ticket</th><th>Machine</th><th>Problem</th><th>Priority</th><th>Status</th><th>Reported</th><th /></tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className={flash === t.id ? 'flash' : ''}>
                <td><b className="tid">{t.id}</b>{(t.report_count ?? 1) > 1 && <div className="small recurring-txt">reported {t.report_count}×</div>}{t.recurring && <div className="small recurring-txt">↻ {t.linked_ticket_ids.join(', ')}</div>}</td>
                <td>{machineName[t.machine_id] ?? t.machine_id}</td>
                <td className="desc">{t.description}{t.language && <span className="muted small"> · {LANG[t.language] ?? t.language}</span>}</td>
                <td><span className={`tag p-${t.priority}`}>{t.priority}</span></td>
                <td><Status s={t.status} /></td>
                <td className="small">{workerName[t.worker_id] ?? t.worker_id}<div className="muted">{ago(t.created_at)}</div></td>
                <td><TicketActions t={t} onSchedule={onSchedule} onAdvance={onAdvance} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="muted pad">No tickets here.</p>}
      </div>
    </section>
  );
}

function Approvals({ token, d, machineName, workerName }: ViewProps & { token: string; d: PortalData }) {
  const pending = d.reassign.filter((r) => r.status === 'pending_supervisor');
  const decide = async (path: string, body: object) => { await call(token, path, { method: 'POST', body: JSON.stringify(body) }); d.reload(); };
  return (
    <div className="grid2">
      <section className="card">
        <h3>Machine reassignments <span className="count">{pending.length}</span></h3>
        {pending.length === 0 && <p className="muted">Nothing waiting.</p>}
        {pending.map((r) => (
          <article key={r.id} className="ticket">
            <div className="row between"><b>{workerName[r.worker_id] ?? r.worker_id}</b><span className="muted small">{r.id} · {ago(r.created_at)}</span></div>
            <p>{machineName[r.from_machine_id] ?? r.from_machine_id} → {r.to_machine_id ? machineName[r.to_machine_id] ?? r.to_machine_id : 'any free machine'}</p>
            <p className="muted small">{r.reason}{r.decision_reason ? ` · ${r.decision_reason}` : ''}</p>
            <div className="row gap-s">
              <button className="btn sm" onClick={() => decide(`/v1/reassignments/${r.id}/decision`, { approve: true, reason: 'Approved from admin portal' })}>Approve</button>
              <button className="btn ghost sm danger" onClick={() => decide(`/v1/reassignments/${r.id}/decision`, { approve: false, reason: 'Not possible this shift' })}>Reject</button>
            </div>
          </article>
        ))}
      </section>
      <section className="card">
        <h3>New signups <span className="count">{d.signups.length}</span></h3>
        {d.signups.length === 0 && <p className="muted">No signups waiting.</p>}
        {d.signups.map((w) => (
          <article key={w.id} className="ticket">
            <div className="row between"><b>{w.name}</b><span className="muted small">{w.id}{w.created_at ? ` · ${ago(w.created_at)}` : ''}</span></div>
            <p>{w.department} · Shift {w.shift_id} · speaks {(w.spoken_languages?.length ? w.spoken_languages : [w.preferred_language]).map((l) => LANG[l] ?? l).join(', ')}</p>
            {w.phone && <p className="muted small">{w.phone}</p>}
            <div className="row gap-s">
              <button className="btn sm" onClick={() => decide(`/v1/signups/${w.id}/decision`, { approve: true })}>Approve</button>
              <button className="btn ghost sm danger" onClick={() => decide(`/v1/signups/${w.id}/decision`, { approve: false })}>Reject</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function Team({ workers, tickets }: { workers: Worker[]; tickets: Ticket[] }) {
  const reported = (id: string) => tickets.filter((t) => t.worker_id === id).length;
  return (
    <section className="card">
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Shift</th><th>Speaks</th><th>Tickets</th><th>Status</th></tr></thead>
          <tbody>
            {workers.map((w) => (
              <tr key={w.id}>
                <td><div className="row gap-s"><span className="avatar sm">{w.name[0]}</span><div><b>{w.name}</b><div className="muted small">{w.id}{w.email ? ` · ${w.email}` : ''}</div></div></div></td>
                <td className="cap">{w.role}</td><td>{w.department}</td><td>{w.shift_id}</td>
                <td>{(w.spoken_languages?.length ? w.spoken_languages : [w.preferred_language]).map((l) => LANG[l] ?? l).join(', ')}</td><td>{reported(w.id)}</td>
                <td><span className={`pill ${w.status === 'active' ? 'ok' : w.status === 'pending' ? 'warn' : ''}`}>{w.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {workers.length === 0 && <p className="muted pad">No team members found.</p>}
      </div>
    </section>
  );
}

function Activity({ audit, workerName }: { audit: AuditRow[]; workerName: Record<string, string> }) {
  return <section className="card"><Timeline audit={audit} workerName={workerName} /></section>;
}

function Timeline({ audit, workerName, compact }: { audit: AuditRow[]; workerName: Record<string, string>; compact?: boolean }) {
  const rows = audit.filter((a) => a.action !== 'resolve_machine');
  if (rows.length === 0) return <p className="muted">No activity yet. Ask a worker to talk to KamSathi.</p>;
  return (
    <ol className="timeline">
      {rows.map((a) => (
        <li key={a.id} className={`o-${a.outcome} ${a.action === 'emergency_detected' ? 'emergency' : ''}`}>
          <span className="t">{time(a.at)}</span><span className="dot" aria-hidden />
          <div>
            <div className="what">{ACTION_LABEL[a.action] ?? a.action.replace(/_/g, ' ')} <span className={`outcome o-${a.outcome}`}>{a.outcome.replace('_', ' ')}</span></div>
            <div className="muted small">
              {a.worker_id ? workerName[a.worker_id] ?? a.worker_id : 'system'} · {a.actor === 'agent' ? 'by voice' : a.actor}{a.language ? ` · ${LANG[a.language] ?? a.language}` : ''}{a.latency_ms ? ` · ${a.latency_ms} ms` : ''}
              {a.result && 'ticket_id' in a.result ? ` · ${String(a.result.ticket_id)}` : ''}{a.result && 'request_id' in a.result ? ` · ${String(a.result.request_id)}` : ''}
              {a.trace_id && <>
                {' · trace '}<code className="trace-link" title={`Trace ${a.trace_id}`}>{a.trace_id.slice(0, 12)}</code>
                {import.meta.env.VITE_CLOUD_TRACE_PROJECT && <> · <a className="trace-link" href={`https://console.cloud.google.com/traces/list?project=${encodeURIComponent(import.meta.env.VITE_CLOUD_TRACE_PROJECT)}&tid=${a.trace_id}`} target="_blank" rel="noreferrer">Open in Cloud Trace ↗</a></>}
              </>}
            </div>
            {!compact && a.result && 'action' in a.result && <pre className="receipt">{JSON.stringify(a.result, null, 2)}</pre>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string | number; tone?: 'ok' }) {
  return <div className={`kpi ${tone ?? ''}`}><div className="v">{value}</div><div className="l">{label}</div></div>;
}

type CrmInfo = {
  company: { id: string; name: string } | null; provider: string; label: string; record: string | null;
  enabled: boolean; configured?: boolean; ok?: boolean; error?: string; api_requests_remaining?: number | null;
  available: Record<string, boolean>; options: { provider: string; label: string; record: string | null }[];
  crm_mirrors?: string[]; mirrors?: { provider: string; label: string; ok?: boolean; configured?: boolean; error?: string }[];
};

/** Which CRM this company records tickets in, its health, and a switch for supervisors. */
function CrmPanel({ token, canEdit }: { token: string; canEdit: boolean }) {
  const [info, setInfo] = useState<CrmInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => { call<CrmInfo>(token, '/v1/company/crm').then(setInfo).catch((e) => setErr((e as Error).message)); }, [token]);
  useEffect(() => { load(); const t = window.setInterval(load, 30000); return () => window.clearInterval(t); }, [load]);
  const save = async (body: { provider?: string; mirrors?: string[] }) => {
    setBusy(true); setErr(null);
    try { await call(token, '/v1/company/crm', { method: 'PUT', body: JSON.stringify(body) }); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const choose = (provider: string) => save({ provider });
  const mirrorSet = new Set(info?.crm_mirrors ?? []);
  const toggleMirror = (p: string) => {
    const next = new Set(mirrorSet);
    if (next.has(p)) next.delete(p); else next.add(p);
    save({ mirrors: [...next] });
  };
  const mirrorOptions = (info?.options ?? []).filter((o) => o.provider !== 'none' && o.provider !== info?.provider);
  const state = !info ? '…' : info.provider === 'none' ? 'Not connected' : info.ok ? 'Connected' : info.configured === false ? 'Credentials missing' : 'Error';
  return (
    <section className="card">
      <div className="card-head">
        <div><h3>CRM · {info?.company?.name ?? 'Company'}</h3>
          <p className="muted">{info?.provider === 'none' ? 'Tickets stay in KamSathi only.' : `Every voice ticket is mirrored as a ${info?.label ?? ''} record.`}
            {info?.api_requests_remaining != null && ` ${info.api_requests_remaining.toLocaleString()} API calls left today.`}</p></div>
        <span className={`pill ${info?.ok ? 'ok' : info?.provider === 'none' ? '' : 'warn'}`}>{state}</span>
      </div>
      <div className="seg">
        {info?.options.map((o) => (
          <button key={o.provider} className={info.provider === o.provider ? 'on' : ''} disabled={busy || !canEdit || info.provider === o.provider}
            onClick={() => choose(o.provider)} title={o.provider !== 'none' && !info.available[o.provider] ? 'Add credentials in the server environment first' : ''}>
            {o.label}{o.provider !== 'none' && !info.available[o.provider] ? ' (not set up)' : ''}
          </button>
        ))}
      </div>
      {info && info.provider !== 'none' && mirrorOptions.length > 0 && (
        <div className="mirrors">
          <p className="muted small">Also copy every ticket to:</p>
          {mirrorOptions.map((o) => {
            const h = info.mirrors?.find((m) => m.provider === o.provider);
            return (
              <label key={o.provider} className="small">
                <input type="checkbox" checked={mirrorSet.has(o.provider)} disabled={busy || !canEdit || !info.available[o.provider]}
                  onChange={() => toggleMirror(o.provider)} />{' '}
                {o.label} {o.record ? `${o.record}s` : ''}
                {!info.available[o.provider] ? ' (not set up)' : h ? (h.ok ? ' · connected' : ` · ${h.error ?? 'error'}`) : ''}
              </label>
            );
          })}
        </div>
      )}
      {(err || info?.error) && <p className="error">{err ?? info?.error}</p>}
      <p className="muted small">Server: {OPS_URL}</p>
    </section>
  );
}
