import { useState } from 'react';
import { call, type Complaint, type HrRequest } from './api';

const LANG: Record<string, string> = { hi: 'Hindi', en: 'English', hinglish: 'Hinglish', mr: 'Marathi', ta: 'Tamil', te: 'Telugu', bn: 'Bengali', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi', or: 'Odia', ur: 'Urdu', as: 'Assamese', brx: 'Bodo', doi: 'Dogri', ks: 'Kashmiri', kok: 'Konkani', mai: 'Maithili', mni: 'Manipuri', ne: 'Nepali', sa: 'Sanskrit', sat: 'Santali', sd: 'Sindhi', ar: 'Arabic', de: 'German', es: 'Spanish', fr: 'French', id: 'Indonesian', it: 'Italian', ja: 'Japanese', ko: 'Korean', nl: 'Dutch', pl: 'Polish', pt: 'Portuguese', ru: 'Russian', th: 'Thai', tr: 'Turkish', vi: 'Vietnamese', zh: 'Chinese' };
const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  return s < 3600 ? `${Math.max(1, Math.floor(s / 60))} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(iso).toLocaleDateString();
};
const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short' });

/** Leave and other HR requests raised by voice; supervisors approve or reject with a note. */
export function HrView({ token, rows, reload, canEdit }: { token: string; rows: HrRequest[]; reload: () => void; canEdit: boolean }) {
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [note, setNote] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const list = rows.filter((r) => filter === 'all' || r.status === 'pending');
  const decide = async (r: HrRequest, approve: boolean) => {
    setErr(null);
    try { await call(token, `/v1/hr/requests/${r.id}/decision`, { method: 'POST', body: JSON.stringify({ approve, note: note[r.id]?.trim() || undefined }) }); reload(); }
    catch (e) { setErr((e as Error).message); }
  };
  return (
    <section className="card">
      <div className="row between wrap gap">
        <div className="seg">{(['pending', 'all'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
        <span className="muted small">Raised by workers by voice. Approving leave deducts it from their balance.</span>
      </div>
      {err && <p className="error">{err}</p>}
      {list.length === 0 && <p className="muted pad">{filter === 'pending' ? 'Nothing waiting for you.' : 'No HR requests yet.'}</p>}
      <div className="list">
        {list.map((r) => (
          <article key={r.id} className="ticket">
            <div className="row between wrap gap">
              <span><b className="tid">{r.id}</b> · <b>{r.worker_name ?? r.worker_id}</b> · {r.type_label}{r.leave_type ? ` (${r.leave_type})` : ''}</span>
              <span className={`pill s-${r.status}`}>{r.status}</span>
            </div>
            {r.from_date && <p><b>{day(r.from_date)}{r.to_date && r.to_date !== r.from_date ? ` – ${day(r.to_date)}` : ''}</b> · {r.days} day{r.days === 1 ? '' : 's'}</p>}
            <p>{r.details}</p>
            <p className="muted small">{ago(r.created_at)}{r.language ? ` · said in ${LANG[r.language] ?? r.language}` : ''}{r.decision_note ? ` · note: ${r.decision_note}` : ''}</p>
            {r.status === 'pending' && canEdit && (
              <div className="row gap-s wrap">
                <input className="input grow" placeholder="Note to the worker (optional)" value={note[r.id] ?? ''} onChange={(e) => setNote({ ...note, [r.id]: e.target.value })} />
                <button className="btn sm" onClick={() => decide(r, true)}>{r.type === 'leave' ? 'Approve' : 'Mark done'}</button>
                <button className="btn ghost sm danger" onClick={() => decide(r, false)}>Reject</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

const NEXT: Record<string, { status: string; label: string } | undefined> = {
  submitted: { status: 'under_review', label: 'Start review' },
  under_review: { status: 'resolved', label: 'Mark resolved' },
};

/** Complaints and grievances. Anonymous ones never show who filed them. */
export function ComplaintsView({ token, rows, reload, canEdit }: { token: string; rows: Complaint[]; reload: () => void; canEdit: boolean }) {
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [resolution, setResolution] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const list = rows.filter((c) => filter === 'all' || !['resolved', 'closed'].includes(c.status));
  const advance = async (c: Complaint) => {
    const next = NEXT[c.status]; if (!next) return;
    setErr(null);
    try {
      await call(token, `/v1/complaints/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: next.status, resolution: resolution[c.id]?.trim() || undefined }) });
      reload();
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <section className="card">
      <div className="row between wrap gap">
        <div className="seg">{(['open', 'all'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
        <span className="muted small">Workers are told when the status changes. Harassment and safety complaints are marked high.</span>
      </div>
      {err && <p className="error">{err}</p>}
      {list.length === 0 && <p className="muted pad">No open complaints.</p>}
      <div className="list">
        {list.map((c) => (
          <article key={c.id} className="ticket">
            <div className="row between wrap gap">
              <span><b className="tid">{c.id}</b> · {c.category_label} · {c.anonymous ? <span className="tag recurring">Anonymous</span> : <b>{c.worker_name ?? c.worker_id}</b>}</span>
              <span className="row gap-s">{c.priority === 'high' && <span className="tag p-high">high</span>}<span className={`pill s-${c.status}`}>{c.status.replace('_', ' ')}</span></span>
            </div>
            <p>{c.details}</p>
            <p className="muted small">{ago(c.created_at)}{c.language ? ` · said in ${LANG[c.language] ?? c.language}` : ''}{c.resolution ? ` · resolution: ${c.resolution}` : ''}</p>
            {NEXT[c.status] && canEdit && (
              <div className="row gap-s wrap">
                {c.status === 'under_review' && <input className="input grow" placeholder="What was done (the worker will hear this)" value={resolution[c.id] ?? ''} onChange={(e) => setResolution({ ...resolution, [c.id]: e.target.value })} />}
                <button className="btn sm" onClick={() => advance(c)}>{NEXT[c.status]!.label}</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
