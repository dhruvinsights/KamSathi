import { useCallback, useEffect, useRef, useState } from 'react';
import { call } from './api';

/**
 * Company knowledge: bulk upload documents (PDF, Markdown, text, CSV FAQs) that KamSathi answers
 * from, the company profile workers see, and a box to test questions the way a worker would ask.
 */
type Doc = { id: string; title: string; category: string; language: string; format: string; chars: number; chunks: number; created_at: string };
type Draft = { key: string; title: string; category: string; format: 'markdown' | 'text' | 'csv'; text: string; source: string; error?: string };
type Hit = { doc_id: string; title: string; section: string; text: string; score: number };
type Profile = { about?: string; address?: string; hr_contact?: string; emergency_numbers?: string; canteen?: string; transport?: string; medical?: string; pay_day?: string; holidays?: { date: string; name: string }[] };

const CATEGORIES = ['hr', 'safety', 'sop', 'policy', 'faq', 'company', 'benefits', 'other'];
const CATEGORY_LABEL: Record<string, string> = { hr: 'HR', safety: 'Safety', sop: 'SOP', policy: 'Policy', faq: 'FAQ', company: 'Company', benefits: 'Benefits', other: 'Other' };
const MAX_BATCH_CHARS = 9_000_000;

async function pdfText(file: File) {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = '', out = '', lastY: number | null = null;
    for (const item of content.items as { str: string; transform: number[]; hasEOL?: boolean }[]) {
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) { out += `${line.trim()}\n`; line = ''; }
      line += item.str; lastY = y;
      if (item.hasEOL) { out += `${line.trim()}\n`; line = ''; lastY = null; }
    }
    pages.push((out + line).trim());
  }
  return pages.join('\n\n');
}

const guessCategory = (name: string) => {
  const n = name.toLowerCase();
  if (/faq|question/.test(n)) return 'faq';
  if (/hr|leave|salary|payroll|attendance|chhutti/.test(n)) return 'hr';
  if (/safety|fire|ppe|emergency|loto/.test(n)) return 'safety';
  if (/sop|procedure|maintenance/.test(n)) return 'sop';
  if (/benefit|pf|esi|insurance|bonus/.test(n)) return 'benefits';
  if (/polic/.test(n)) return 'policy';
  return 'other';
};

async function readFile(file: File): Promise<Draft> {
  const key = `${file.name}-${file.size}-${file.lastModified}`;
  const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const base = { key, title, category: guessCategory(file.name), source: file.name };
  try {
    if (ext === 'pdf') {
      const text = await pdfText(file);
      return { ...base, format: 'text', text, error: text.length < 20 ? 'No text found: this looks like a scanned PDF. Upload a text PDF or paste the text.' : undefined };
    }
    if (['md', 'markdown', 'txt', 'csv'].includes(ext)) {
      return { ...base, format: ext === 'csv' ? 'csv' : ext === 'txt' ? 'text' : 'markdown', text: await file.text(), category: ext === 'csv' ? 'faq' : base.category };
    }
    return { ...base, format: 'text', text: '', error: 'Unsupported file. Use PDF, Markdown, text or CSV (save Word files as PDF).' };
  } catch (e) {
    return { ...base, format: 'text', text: '', error: `Could not read this file: ${(e as Error).message}` };
  }
}

export function KnowledgeView({ token, canEdit }: { token: string; canEdit: boolean }) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [drag, setDrag] = useState(false);
  const [paste, setPaste] = useState({ title: '', text: '', category: 'faq' });
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => { call<Doc[]>(token, '/v1/knowledge').then(setDocs).catch((e) => setMsg({ ok: false, text: (e as Error).message })); }, [token]);
  useEffect(load, [load]);

  const addFiles = async (files: FileList | File[]) => {
    const list = [...files].slice(0, 50);
    setBusy(true); setMsg(null);
    const read = await Promise.all(list.map(readFile));
    setDrafts((d) => [...d.filter((x) => !read.some((r) => r.key === x.key)), ...read]);
    setBusy(false);
  };
  const update = (key: string, patch: Partial<Draft>) => setDrafts((d) => d.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const ready = drafts.filter((d) => !d.error && d.text.trim().length >= 20);
  const total = ready.reduce((s, d) => s + d.text.length, 0);

  const upload = async () => {
    if (!ready.length) return;
    if (total > MAX_BATCH_CHARS) { setMsg({ ok: false, text: 'That is too much text for one upload. Upload in smaller batches.' }); return; }
    setBusy(true); setMsg(null);
    try {
      const r = await call<{ receipt: { count: number; chunks: number } }>(token, '/v1/knowledge', {
        method: 'POST', body: JSON.stringify({ documents: ready.map(({ title, category, format, text }) => ({ title, category, format, text })) }),
      });
      setMsg({ ok: true, text: `Added ${r.receipt.count} document${r.receipt.count > 1 ? 's' : ''} (${r.receipt.chunks} searchable sections). KamSathi can answer from them now.` });
      setDrafts((d) => d.filter((x) => !ready.includes(x)));
      load();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };

  const addPasted = () => {
    if (!paste.title.trim() || paste.text.trim().length < 20) return;
    setDrafts((d) => [...d, { key: `paste-${Date.now()}`, title: paste.title.trim(), category: paste.category, format: 'markdown', text: paste.text, source: 'Pasted text' }]);
    setPaste({ title: '', text: '', category: paste.category });
  };

  const remove = async (d: Doc) => {
    setBusy(true);
    try { await call(token, `/v1/knowledge/${d.id}`, { method: 'DELETE' }); load(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };

  return (
    <div className="stack">
      <div className="grid2">
        <section className="card">
          <h3>Add knowledge in bulk</h3>
          <p className="muted">Policies, HR rules, SOPs, canteen and bus timings, benefits, FAQs. Workers can then just ask KamSathi, in their own language.</p>
          <div className={`drop ${drag ? 'on' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); if (canEdit) addFiles(e.dataTransfer.files); }}
            onClick={() => canEdit && input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && input.current?.click()}>
            <b>Drop files here</b> or click to choose
            <span className="muted small">PDF, Markdown, text or CSV · up to 50 at once · CSV with Question,Answer columns becomes an FAQ</span>
          </div>
          <input ref={input} type="file" multiple hidden accept=".pdf,.md,.markdown,.txt,.csv" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
          <details className="paste">
            <summary>Or paste text</summary>
            <div className="stack" style={{ marginTop: 10 }}>
              <div className="row gap">
                <input className="input grow" placeholder="Title, e.g. Diwali holiday notice" value={paste.title} onChange={(e) => setPaste({ ...paste, title: e.target.value })} />
                <select className="input" style={{ width: 130 }} value={paste.category} onChange={(e) => setPaste({ ...paste, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                </select>
              </div>
              <textarea className="input" rows={5} placeholder="Paste the text. Use '## Heading' lines to split it into sections." value={paste.text} onChange={(e) => setPaste({ ...paste, text: e.target.value })} />
              <button className="btn ghost" onClick={addPasted} disabled={!paste.title.trim() || paste.text.trim().length < 20}>Add to the list</button>
            </div>
          </details>

          {drafts.length > 0 && (
            <div className="drafts">
              {drafts.map((d) => (
                <div key={d.key} className={`draft ${d.error ? 'bad' : ''}`}>
                  <input className="input" value={d.title} onChange={(e) => update(d.key, { title: e.target.value })} aria-label="Title" />
                  <select className="input" value={d.category} onChange={(e) => update(d.key, { category: e.target.value })} aria-label="Category">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                  </select>
                  <span className="muted small">{d.error ?? `${d.source} · ${d.text.length.toLocaleString()} characters`}</span>
                  <button className="icon-btn" aria-label={`Remove ${d.title}`} onClick={() => setDrafts((x) => x.filter((y) => y.key !== d.key))}>×</button>
                </div>
              ))}
              <div className="row between wrap gap">
                <span className="muted small">{ready.length} ready · {total.toLocaleString()} characters</span>
                <button className="btn" onClick={upload} disabled={busy || !ready.length || !canEdit}>{busy ? 'Working…' : `Upload ${ready.length || ''} to KamSathi`}</button>
              </div>
            </div>
          )}
          {msg && <p className={msg.ok ? 'okmsg' : 'error'}>{msg.text}</p>}
          {!canEdit && <p className="muted small">Only supervisors can change company knowledge.</p>}
        </section>

        <TestAsk token={token} />
      </div>

      <section className="card">
        <div className="card-head"><h3>Company documents <span className="count">{docs.length}</span></h3>
          <span className="muted small">Built-in safety SOPs are always included.</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Document</th><th>Type</th><th>Sections</th><th>Size</th><th>Added</th><th /></tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id}>
                  <td><b>{d.title}</b><div className="muted small">{d.id}{d.id.startsWith('PROFILE-') ? ' · from Company profile' : ''}</div></td>
                  <td><span className="tag">{CATEGORY_LABEL[d.category] ?? d.category}</span></td>
                  <td>{d.chunks}</td>
                  <td className="small">{d.chars.toLocaleString()} chars</td>
                  <td className="small muted">{new Date(d.created_at).toLocaleDateString()}</td>
                  <td>{!d.id.startsWith('PROFILE-') && <button className="btn ghost sm danger" onClick={() => remove(d)} disabled={busy || !canEdit}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {docs.length === 0 && <p className="muted pad">No company documents yet.</p>}
        </div>
      </section>

      <ProfileForm token={token} canEdit={canEdit} onSaved={load} />
    </div>
  );
}

/** Check what KamSathi would find for a worker's question, before anyone asks it on the floor. */
function TestAsk({ token }: { token: string }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const ask = async (e: React.FormEvent) => {
    e.preventDefault(); if (!q.trim()) return; setErr(null);
    try { const r = await call<{ results: Hit[] }>(token, `/v1/policies/search?q=${encodeURIComponent(q)}&limit=4`); setHits(r.results); }
    catch (e2) { setErr((e2 as Error).message); }
  };
  return (
    <section className="card">
      <h3>Test a question</h3>
      <p className="muted">See which passages KamSathi would answer from. Try Hindi or Hinglish too, e.g. "tankha kab aati hai".</p>
      <form className="row gap" onSubmit={ask}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Canteen lunch timing?" />
        <button className="btn" type="submit">Search</button>
      </form>
      {err && <p className="error">{err}</p>}
      {hits && hits.length === 0 && <p className="muted">Nothing found. KamSathi will say it does not know and offer to ask the supervisor.</p>}
      <div className="hits">
        {hits?.map((h, i) => (
          <div key={i} className="hit">
            <div className="row between"><b>{h.section}</b><span className="muted small">{h.title}</span></div>
            <p className="small">{h.text.length > 320 ? `${h.text.slice(0, 320)}…` : h.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const PROFILE_FIELDS: { key: keyof Profile; label: string; hint: string; long?: boolean }[] = [
  { key: 'about', label: 'About the company', hint: 'What you make, plants, lines', long: true },
  { key: 'hr_contact', label: 'HR contact', hint: 'Name, where to find them, extension, hours' },
  { key: 'emergency_numbers', label: 'Emergency numbers', hint: 'Plant emergency, ambulance, security' },
  { key: 'canteen', label: 'Canteen timings', hint: 'Breakfast, lunch, dinner, price' },
  { key: 'transport', label: 'Company bus', hint: 'Routes and pick-up times per shift', long: true },
  { key: 'medical', label: 'Medical room', hint: 'Location, hours, doctor visits' },
  { key: 'pay_day', label: 'Salary day', hint: 'e.g. 7th of every month' },
  { key: 'address', label: 'Address', hint: 'Plant address' },
];

function ProfileForm({ token, canEdit, onSaved }: { token: string; canEdit: boolean; onSaved: () => void }) {
  const [p, setP] = useState<Profile | null>(null);
  const [holidays, setHolidays] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    call<{ profile: Profile }>(token, '/v1/company/profile').then((r) => {
      setP(r.profile ?? {});
      setHolidays((r.profile?.holidays ?? []).map((h) => `${h.date}, ${h.name}`).join('\n'));
    }).catch((e) => setMsg({ ok: false, text: (e as Error).message }));
  }, [token]);
  if (!p) return null;
  const save = async () => {
    setBusy(true); setMsg(null);
    const hs = holidays.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [date, ...rest] = l.split(','); return { date: date.trim(), name: rest.join(',').trim() }; });
    try {
      await call(token, '/v1/company/profile', { method: 'PUT', body: JSON.stringify({ ...p, holidays: hs }) });
      setMsg({ ok: true, text: 'Saved. Workers see it in the app and KamSathi answers from it.' }); onSaved();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };
  return (
    <section className="card">
      <div className="card-head"><div><h3>Company profile</h3><p className="muted">Shown in the app under Company info and searchable by voice.</p></div>
        <button className="btn" onClick={save} disabled={busy || !canEdit}>{busy ? 'Saving…' : 'Save profile'}</button></div>
      <div className="form-grid">
        {PROFILE_FIELDS.map((f) => (
          <label key={f.key} className={f.long ? 'span2' : ''}>{f.label}
            {f.long
              ? <textarea className="input" rows={3} placeholder={f.hint} value={(p[f.key] as string) ?? ''} onChange={(e) => setP({ ...p, [f.key]: e.target.value })} disabled={!canEdit} />
              : <input className="input" placeholder={f.hint} value={(p[f.key] as string) ?? ''} onChange={(e) => setP({ ...p, [f.key]: e.target.value })} disabled={!canEdit} />}
          </label>
        ))}
        <label className="span2">Holidays (one per line: YYYY-MM-DD, name)
          <textarea className="input" rows={4} value={holidays} onChange={(e) => setHolidays(e.target.value)} placeholder={'2026-12-25, Christmas\n2027-01-26, Republic Day'} disabled={!canEdit} />
        </label>
      </div>
      {msg && <p className={msg.ok ? 'okmsg' : 'error'}>{msg.text}</p>}
    </section>
  );
}
