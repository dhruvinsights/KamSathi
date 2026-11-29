import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalize } from './domain.js';

// Hinglish / Hindi colloquialisms mapped onto the vocabulary used in the SOPs.
const SYNONYMS = {
  band: ['stop', 'breakdown'], 'बंद': ['stop', 'breakdown'], kharab: ['fault', 'breakdown'], 'खराब': ['fault', 'breakdown'],
  aag: ['fire'], 'आग': ['fire'], chot: ['injury'], 'चोट': ['injury'], dhuan: ['smoke', 'fire'], 'धुआं': ['smoke', 'fire'],
  gas: ['gas', 'leak'], leak: ['leak'], current: ['electric', 'shock'], jhatka: ['electric', 'shock'], 'झटका': ['electric', 'shock'],
  chhutti: ['leave'], 'छुट्टी': ['leave'], shift: ['shift'], machine: ['machine'], 'मशीन': ['machine'],
  dusri: ['another', 'second'], 'दूसरी': ['another', 'second'], baar: ['again', 'recurring', 'times'], 'बार': ['again', 'recurring', 'times'],
  phir: ['again', 'recurring'], 'फिर': ['again', 'recurring'], move: ['reassignment', 'moved'], transfer: ['reassignment'], reassign: ['reassignment'],
  salary: ['salary', 'wage', 'pay'], tankha: ['salary', 'wage'], tankhwah: ['salary', 'wage'], 'तनख्वाह': ['salary', 'wage'], pagar: ['salary', 'wage'], 'वेतन': ['salary', 'wage'],
  payslip: ['payslip', 'salary'], pf: ['provident', 'pf'], esi: ['esi', 'insurance'], advance: ['advance', 'loan'], bonus: ['bonus'], overtime: ['overtime', 'ot'],
  shikayat: ['complaint', 'grievance'], 'शिकायत': ['complaint', 'grievance'], complaint: ['complaint', 'grievance'], harassment: ['harassment', 'posh'],
  canteen: ['canteen', 'food', 'lunch'], khana: ['canteen', 'food'], 'खाना': ['canteen', 'food'], bus: ['bus', 'transport'], gaadi: ['transport'],
  holiday: ['holiday'], chutti: ['leave', 'holiday'], 'अवकाश': ['leave', 'holiday'], hazri: ['attendance'], 'हाजिरी': ['attendance'], attendance: ['attendance'],
  doctor: ['medical', 'first', 'aid'], dawai: ['medical'], uniform: ['uniform', 'ppe'], joota: ['shoes', 'ppe'], helmet: ['helmet', 'ppe'],
  repair: ['maintenance'], theek: ['repair', 'maintenance'], 'ठीक': ['repair', 'maintenance'], lock: ['lockout'], tag: ['tagout'],
};

const STOP = new Set(['the', 'a', 'an', 'is', 'to', 'of', 'and', 'or', 'in', 'on', 'for', 'my', 'me', 'i', 'what', 'how',
  'ka', 'ki', 'ke', 'hai', 'ho', 'kya', 'kaise', 'mera', 'meri', 'mujhe', 'को', 'का', 'की', 'के', 'है', 'में', 'क्या', 'मेरी', 'मुझे']);

function tokens(text) {
  const out = [];
  for (const t of normalize(text).split(' ')) {
    if (!t || STOP.has(t)) continue;
    out.push(t);
    for (const s of SYNONYMS[t] ?? []) out.push(s);
  }
  return out;
}

/** Splits markdown SOPs into heading-level chunks with front-matter metadata. */
export function loadPolicies(dir) {
  const chunks = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const raw = readFileSync(join(dir, file), 'utf8');
    const fm = /^---\n([\s\S]*?)\n---\n/.exec(raw);
    const meta = Object.fromEntries((fm?.[1] ?? '').split('\n').map((l) => l.split(/:\s*/, 2)).filter((p) => p.length === 2));
    const body = fm ? raw.slice(fm[0].length) : raw;
    let section = meta.title ?? file;
    let buf = [];
    const flush = () => {
      const text = buf.join('\n').trim();
      if (text) chunks.push({ doc_id: meta.id ?? file, title: meta.title ?? file, version: meta.version ?? '1', site: meta.site ?? 'ALL', language: meta.language ?? 'en', section, text });
      buf = [];
    };
    for (const line of body.split('\n')) {
      const h = /^#{1,3}\s+(.*)/.exec(line);
      if (h) { flush(); section = h[1].trim(); } else buf.push(line);
    }
    flush();
  }
  return chunks;
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean));
}

const MAX_CHUNK = 900;

/** Splits an uploaded company document into searchable chunks (FAQ rows, headings, then paragraphs). */
export function chunkDocument(doc) {
  const base = { doc_id: doc.id, title: doc.title, version: String(doc.version ?? '1'), site: 'ALL', language: doc.language ?? 'en',
    category: doc.category ?? 'other', company_id: doc.company_id ?? 'ALL' };
  const out = [];
  if (doc.format === 'csv') {
    const [head, ...rows] = parseCsv(doc.text);
    if (!head) return out;
    const lower = head.map((h) => h.toLowerCase());
    const qi = lower.findIndex((h) => /question|query|sawal|topic/.test(h));
    const ai = lower.findIndex((h) => /answer|reply|jawab|details/.test(h));
    for (const r of rows) {
      if (qi >= 0 && ai >= 0) out.push({ ...base, section: r[qi], text: r[ai] });
      else out.push({ ...base, section: r[0], text: head.map((h, i) => `${h}: ${r[i] ?? ''}`).join('\n') });
    }
    return out.filter((c) => c.section && c.text);
  }
  let section = doc.title; let buf = [];
  const flush = () => {
    const text = buf.join('\n').trim(); buf = [];
    if (!text) return;
    // Long sections are cut at paragraph boundaries so each chunk stays focused.
    let cur = '';
    for (const para of text.split(/\n\s*\n/)) {
      if (cur && cur.length + para.length > MAX_CHUNK) { out.push({ ...base, section, text: cur.trim() }); cur = ''; }
      cur += `${para}\n\n`;
      while (cur.length > MAX_CHUNK * 1.6) { out.push({ ...base, section, text: cur.slice(0, MAX_CHUNK).trim() }); cur = cur.slice(MAX_CHUNK); }
    }
    if (cur.trim()) out.push({ ...base, section, text: cur.trim() });
  };
  for (const line of String(doc.text).split('\n')) {
    const h = /^#{1,3}\s+(.*)/.exec(line);
    if (h) { flush(); section = h[1].trim(); } else buf.push(line);
  }
  flush();
  return out;
}

/**
 * Search over the built-in SOPs plus every company's uploaded knowledge. Uploaded documents are
 * only returned to workers of the company that uploaded them.
 */
export function createPolicyIndex(dir, { embedder = null } = {}) {
  const builtin = loadPolicies(dir).map((c) => ({ ...c, category: 'sop', company_id: 'ALL' }));
  let chunks = [], docs = [], df = new Map(), avgLen = 1, N = 0, vectors = null, indexVersion = 0;

  function build(extra = []) {
    chunks = [...builtin, ...extra];
    docs = chunks.map((c) => tokens(`${c.title} ${c.section} ${c.text}`));
    df = new Map();
    for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
    avgLen = docs.reduce((s, d) => s + d.length, 0) / Math.max(docs.length, 1);
    N = docs.length;
  }
  build();

  function lexicalScores(query, { site = 'ALL', company = null } = {}) {
    const qt = [...new Set(tokens(query))];
    return docs.map((d, i) => {
      const c = chunks[i];
      if (c.site !== 'ALL' && site !== 'ALL' && c.site !== site) return { i, score: 0 };
      if (c.company_id !== 'ALL' && c.company_id !== company) return { i, score: 0 };
      const tf = new Map();
      for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
      let score = 0;
      for (const t of qt) {
        const f = tf.get(t);
        if (!f) continue;
        const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
        score += idf * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (d.length / avgLen))));
      }
      return { i, score };
    });
  }

  function results(scored, limit) {
    const seen = new Set();
    return scored
      .sort((a, b) => b.score - a.score)
      .filter((s) => { const c = chunks[s.i]; const k = `${c.doc_id}:${c.section}:${c.text.slice(0, 40)}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, limit)
      .map((s) => { const { company_id: _c, ...rest } = chunks[s.i]; return { ...rest, score: Number(s.score.toFixed(2)) }; });
  }

  /** BM25 remains the default and the fallback when Vertex AI is not enabled or reachable. */
  function search(query, { site = 'ALL', company = null, limit = 3, minScore = 1.2 } = {}) {
    return results(lexicalScores(query, { site, company }).filter((s) => s.score >= minScore), limit);
  }

  /** Hybrid retrieval adds cross-language semantic similarity while retaining lexical matches. */
  async function searchHybrid(query, { site = 'ALL', company = null, limit = 3, minScore = 1.2, minSimilarity = 0.36 } = {}) {
    if (!embedder || !vectors || !chunks.length) return search(query, { site, company, limit, minScore });
    let queryVector;
    try { queryVector = await embedder.embedQuery(query); }
    catch (e) {
      console.warn(`knowledge query embedding unavailable (${e?.name ?? 'error'}); using BM25`);
      return search(query, { site, company, limit, minScore });
    }
    const lexical = lexicalScores(query, { site, company });
    const ranked = chunks.map((c, i) => {
      if (c.site !== 'ALL' && site !== 'ALL' && c.site !== site) return null;
      if (c.company_id !== 'ALL' && c.company_id !== company) return null;
      const docVector = vectors[i];
      if (!docVector || docVector.length !== queryVector.length) return null;
      const dot = docVector.reduce((sum, v, j) => sum + v * queryVector[j], 0);
      const normA = Math.sqrt(docVector.reduce((sum, v) => sum + v * v, 0));
      const normB = Math.sqrt(queryVector.reduce((sum, v) => sum + v * v, 0));
      const similarity = normA && normB ? dot / (normA * normB) : 0;
      const textScore = lexical[i].score;
      if (similarity < minSimilarity && textScore < minScore) return null;
      const lexicalBoost = textScore / (textScore + 1);
      return { i, score: (0.75 * similarity) + (0.25 * lexicalBoost) };
    }).filter(Boolean);
    return results(ranked, limit);
  }

  async function setUploaded(extra) {
    const version = ++indexVersion;
    build(extra);
    vectors = null;
    if (!embedder) return;
    try {
      const next = await embedder.embedDocuments(chunks);
      if (next.length !== chunks.length) throw new Error('Vertex AI returned an incomplete document index');
      if (version === indexVersion) vectors = next;
    } catch (e) {
      console.warn(`knowledge document embeddings unavailable (${e?.name ?? 'error'}); using BM25`);
    }
  }

  return {
    search,
    searchHybrid,
    /** Replaces all uploaded chunks (called at start-up and after every upload or delete). */
    setUploaded,
    get size() { return chunks.length; },
    documents: [...new Map(builtin.map((c) => [c.doc_id, { id: c.doc_id, title: c.title, version: c.version, language: c.language }])).values()],
  };
}
