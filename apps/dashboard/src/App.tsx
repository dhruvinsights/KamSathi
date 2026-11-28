import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onIdTokenChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { call, OPS_URL, type AuditRow, type Machine, type Metrics, type Notification, type Reassignment, type Signup, type Ticket } from './api';

const ACTION_LABEL: Record<string, string> = {
  get_worker_context: 'Loaded worker context',
  search_workplace_policy: 'Searched SOPs',
  get_machine_status: 'Checked machine status',
  find_previous_incidents: 'Searched incident history',
  create_maintenance_ticket: 'Create maintenance ticket',
  get_ticket_status: 'Checked ticket status',
  request_machine_reassignment: 'Reassignment request',
  notify_supervisor: 'Supervisor escalation',
  resolve_machine: 'Resolved machine name',
  update_ticket_status: 'Ticket status updated',
  decide_reassignment: 'Reassignment decision',
  decide_signup: 'Signup decision',
  session_started: 'Voice session started',
  session_ended: 'Voice session ended',
  language_switched: 'Language switched',
  emergency_detected: 'EMERGENCY detected',
};
const NEXT_STATUS: Record<string, string | undefined> = { open: 'in_progress', assigned: 'in_progress', in_progress: 'resolved' };

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function App() {
  // Firebase keeps the supervisor signed in and refreshes the ID token; each refresh updates the board.
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => onIdTokenChanged(auth, async (u) => setToken(u ? await u.getIdToken() : null)), []);
  if (token === undefined) return <div className="login"><p className="muted">Loading…</p></div>;
  if (!token) return <Login />;
  return <Board token={token} onLogout={() => { signOut(auth).catch(() => {}); }} />;
}

function Login() {
  const [email, setEmail] = useState('meena@kamsathi.demo');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const r = await call<{ worker: { role: string } }>(await cred.user.getIdToken(), '/v1/auth/session');
      if (r.worker.role === 'operator') { await signOut(auth); throw new Error('Supervisor or technician account required'); }
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      setErr(code === 'auth/invalid-credential' ? 'Wrong email or password' : (e as Error).message);
      if (!code.startsWith('auth/')) await signOut(auth).catch(() => {});
    } finally { setBusy(false); }
  };
  return (
    <form className="login" onSubmit={submit}>
      <div className="brand">Kam<span>Sathi</span></div>
      <p className="muted">Control Room · supervisor sign-in</p>
      <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" /></label>
      <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" autoFocus /></label>
      <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      {err && <p className="error">{err}</p>}
      <p className="muted small">Demo supervisor: meena@kamsathi.demo · KamSathi@201 · Server: {OPS_URL}</p>
    </form>
  );
}

function Board({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [reassign, setReassign] = useState<Reassignment[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [notes, setNotes] = useState<Notification[]>([]);
  const [signups, setSignups] = useState<Signup[]>([]);
  const [live, setLive] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const reloadTimer = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [t, a, m, r, mc, n, su] = await Promise.all([
        call<Ticket[]>(token, '/v1/tickets'),
        call<AuditRow[]>(token, '/v1/audit?limit=80'),
        call<Metrics>(token, '/v1/metrics'),
        call<Reassignment[]>(token, '/v1/reassignments'),
        call<Machine[]>(token, '/v1/machines'),
        call<Notification[]>(token, '/v1/notifications'),
        call<Signup[]>(token, '/v1/signups').catch(() => [] as Signup[]),
      ]);
      setTickets(t); setAudit(a); setMetrics(m); setReassign(r); setMachines(mc); setNotes(n); setSignups(su);
    } catch (e) {
      if ((e as { status?: number }).status === 401) onLogout();
    }
  }, [token, onLogout]);

  useEffect(() => {
    load();
    const es = new EventSource(`${OPS_URL}/v1/events?token=${encodeURIComponent(token)}`);
    const schedule = () => {
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
      reloadTimer.current = window.setTimeout(load, 250);
    };
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.addEventListener('ticket', (e) => {
      const t = JSON.parse((e as MessageEvent).data) as Ticket;
      setFlash(t.id);
      window.setTimeout(() => setFlash(null), 4000);
      schedule();
    });
    for (const k of ['audit', 'reassignment', 'notification']) es.addEventListener(k, schedule);
    const poll = window.setInterval(load, 15000);
    return () => { es.close(); window.clearInterval(poll); };
  }, [token, load]);

  const advance = async (t: Ticket) => {
    const next = NEXT_STATUS[t.status];
    if (!next) return;
    await call(token, `/v1/tickets/${t.id}`, { method: 'PATCH', body: JSON.stringify({ status: next, note: next === 'resolved' ? 'Fixed and verified by supervisor' : 'Technician working on it' }) });
    load();
  };
  const decide = async (r: Reassignment, approve: boolean) => {
    await call(token, `/v1/reassignments/${r.id}/decision`, { method: 'POST', body: JSON.stringify({ approve, reason: approve ? 'Approved from control room' : 'Not possible this shift' }) });
    load();
  };
  const decideSignup = async (w: Signup, approve: boolean) => {
    await call(token, `/v1/signups/${w.id}/decision`, { method: 'POST', body: JSON.stringify({ approve }) });
    load();
  };

  const machineName = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m.name])), [machines]);
  const openTickets = tickets.filter((t) => !['resolved', 'closed'].includes(t.status));
  const pending = reassign.filter((r) => r.status === 'pending_supervisor');
  const timeline = audit.filter((a) => !['resolve_machine'].includes(a.action));

  return (
    <div className="board">
      <header>
        <div className="brand">Kam<span>Sathi</span> <em>Control Room</em></div>
        <div className="header-right">
          <span className={`live ${live ? 'on' : ''}`}>{live ? '● LIVE' : '○ reconnecting'}</span>
          <button className="ghost" onClick={onLogout}>Sign out</button>
        </div>
      </header>

      <section className="kpis">
        <Kpi label="Voice sessions" value={metrics?.sessions ?? 0} />
        <Kpi label="Actions completed by voice" value={metrics?.actions_completed ?? 0} />
        <Kpi label="Avg. time to ticket" value={metrics?.avg_seconds_to_ticket != null ? `${metrics.avg_seconds_to_ticket}s` : '—'} />
        <Kpi label="Recurring faults linked" value={metrics?.recurring_tickets ?? 0} />
        <Kpi label="Unconfirmed actions blocked" value={metrics?.unconfirmed_actions_blocked ?? 0} accent="ok" />
        <Kpi label="Languages" value={(metrics?.voice_tickets_by_language ?? []).map((l) => `${l.language} ${l.n}`).join(' · ') || '—'} small />
      </section>

      <main>
        <section className="col">
          <h2>Open tickets <span className="count">{openTickets.length}</span></h2>
          {openTickets.length === 0 && <p className="muted">No open tickets.</p>}
          {openTickets.map((t) => (
            <article key={t.id} className={`ticket ${flash === t.id ? 'flash' : ''} p-${t.priority}`}>
              <div className="row">
                <strong className="tid">{t.id}</strong>
                <span className={`pill s-${t.status}`}>{t.status.replace('_', ' ')}</span>
              </div>
              <div className="machine">{machineName[t.machine_id] ?? t.machine_id}</div>
              <p className="desc">{t.description}</p>
              <div className="tags">
                <span className={`tag p-${t.priority}`}>{t.priority}</span>
                {t.recurring && <span className="tag recurring">recurring · {t.linked_ticket_ids.join(', ')}</span>}
                {t.language && <span className="tag">{t.language}</span>}
                <span className="tag muted">{t.worker_id} · {time(t.created_at)}</span>
              </div>
              {NEXT_STATUS[t.status] && (
                <button className="small-btn" onClick={() => advance(t)}>Mark {NEXT_STATUS[t.status]!.replace('_', ' ')}</button>
              )}
            </article>
          ))}

          <h2 style={{ marginTop: 28 }}>Machines</h2>
          <div className="machines">
            {machines.map((m) => (
              <div key={m.id} className={`mchip m-${m.status}`} title={m.assigned_worker_id ?? 'unstaffed'}>
                <span>{m.name}</span><b>{m.status}</b>
              </div>
            ))}
          </div>
        </section>

        <section className="col wide">
          <h2>Live action timeline</h2>
          <ol className="timeline">
            {timeline.map((a) => (
              <li key={a.id} className={`o-${a.outcome} ${a.action === 'emergency_detected' ? 'emergency' : ''}`}>
                <span className="t">{time(a.at)}</span>
                <span className="dot" />
                <div>
                  <div className="what">
                    {ACTION_LABEL[a.action] ?? a.action}
                    <span className={`outcome o-${a.outcome}`}>{a.outcome.replace('_', ' ')}</span>
                  </div>
                  <div className="meta">
                    {a.worker_id} · {a.actor}{a.language ? ` · ${a.language}` : ''}{a.latency_ms ? ` · ${a.latency_ms} ms` : ''}
                    {a.result && typeof a.result === 'object' && 'ticket_id' in a.result ? ` · ${String(a.result.ticket_id)}` : ''}
                    {a.result && typeof a.result === 'object' && 'request_id' in a.result ? ` · ${String(a.result.request_id)}` : ''}
                  </div>
                  {a.result && 'action' in a.result && <pre className="receipt">{JSON.stringify(a.result, null, 2)}</pre>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="col">
          <CrmPanel token={token} />

          <h2 style={{ marginTop: 28 }}>Approvals <span className="count">{pending.length}</span></h2>
          {pending.length === 0 && <p className="muted">Nothing waiting.</p>}
          {pending.map((r) => (
            <article key={r.id} className="approval">
              <strong>{r.id}</strong> · {r.worker_id}
              <p>{machineName[r.from_machine_id]} → {r.to_machine_id ? machineName[r.to_machine_id] : 'any free machine'}</p>
              <p className="muted small">{r.reason} · {r.decision_reason}</p>
              <div className="row">
                <button className="small-btn ok" onClick={() => decide(r, true)}>Approve</button>
                <button className="small-btn bad" onClick={() => decide(r, false)}>Reject</button>
              </div>
            </article>
          ))}

          <h2 style={{ marginTop: 28 }}>New signups <span className="count">{signups.length}</span></h2>
          {signups.length === 0 && <p className="muted">No signups waiting.</p>}
          {signups.map((w) => (
            <article key={w.id} className="approval">
              <strong>{w.name}</strong> · {w.id}
              <p>{w.department} · Shift {w.shift_id} · {w.preferred_language}</p>
              <p className="muted small">{w.phone}{w.created_at ? ` · ${time(w.created_at)}` : ''}</p>
              <div className="row">
                <button className="small-btn ok" onClick={() => decideSignup(w, true)}>Approve</button>
                <button className="small-btn bad" onClick={() => decideSignup(w, false)}>Reject</button>
              </div>
            </article>
          ))}

          <h2 style={{ marginTop: 28 }}>Notifications</h2>
          {notes.slice(0, 12).map((n) => (
            <div key={n.id} className={`note sev-${n.severity}`}>
              <span className="small muted">{time(n.created_at)}</span>
              <p>{n.message}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

function Kpi({ label, value, small, accent }: { label: string; value: string | number; small?: boolean; accent?: 'ok' }) {
  return (
    <div className="kpi">
      <div className={`v ${small ? 'sm' : ''} ${accent ?? ''}`}>{value}</div>
      <div className="l">{label}</div>
    </div>
  );
}

type CrmInfo = {
  company: { id: string; name: string } | null; provider: string; label: string; record: string | null;
  enabled: boolean; configured?: boolean; ok?: boolean; error?: string; api_requests_remaining?: number | null;
  available: Record<string, boolean>; options: { provider: string; label: string; record: string | null }[];
};

/** Which CRM this company records tickets in, its health, and a switch for supervisors. */
function CrmPanel({ token }: { token: string }) {
  const [info, setInfo] = useState<CrmInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => { call<CrmInfo>(token, '/v1/company/crm').then(setInfo).catch((e) => setErr((e as Error).message)); }, [token]);
  useEffect(() => { load(); const t = window.setInterval(load, 30000); return () => window.clearInterval(t); }, [load]);
  const choose = async (provider: string) => {
    setBusy(true); setErr(null);
    try { await call(token, '/v1/company/crm', { method: 'PUT', body: JSON.stringify({ provider }) }); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const state = !info ? '…' : info.provider === 'none' ? 'Not connected' : info.ok ? 'Connected' : info.configured === false ? 'Credentials missing' : 'Error';
  return (
    <>
      <h2>CRM integration</h2>
      <article className="approval">
        <div className="row"><strong>{info?.company?.name ?? 'Company'}</strong>
          <span className={`pill ${info?.ok ? 's-resolved' : info?.provider === 'none' ? '' : 's-open'}`}>{state}</span></div>
        <p className="muted small">
          {info?.provider === 'none' ? 'Tickets stay in KamSathi only.' : `Voice tickets are recorded as ${info?.label ?? ''}s.`}
          {info?.api_requests_remaining != null && ` · ${info.api_requests_remaining.toLocaleString()} API calls left today`}
        </p>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
          {info?.options.map((o) => (
            <button key={o.provider} className={`small-btn ${info.provider === o.provider ? 'ok' : ''}`} disabled={busy || info.provider === o.provider}
              onClick={() => choose(o.provider)} title={o.provider !== 'none' && !info.available[o.provider] ? 'Add credentials in the server environment first' : ''}>
              {o.label}{o.provider !== 'none' && !info.available[o.provider] ? ' (not set up)' : ''}
            </button>
          ))}
        </div>
        {(err || info?.error) && <p className="error small">{err ?? info?.error}</p>}
      </article>
    </>
  );
}
