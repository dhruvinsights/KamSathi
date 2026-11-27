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

export function createPolicyIndex(dir) {
  const chunks = loadPolicies(dir);
  const docs = chunks.map((c) => tokens(`${c.title} ${c.section} ${c.text}`));
  const df = new Map();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const avgLen = docs.reduce((s, d) => s + d.length, 0) / Math.max(docs.length, 1);
  const N = docs.length;

  /** BM25 over SOP chunks. Returns [] (never invented text) when nothing is relevant. */
  function search(query, { site = 'ALL', limit = 3, minScore = 1.2 } = {}) {
    const qt = [...new Set(tokens(query))];
    const scored = docs.map((d, i) => {
      if (chunks[i].site !== 'ALL' && site !== 'ALL' && chunks[i].site !== site) return { i, score: 0 };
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
    const seen = new Set();
    return scored
      .filter((s) => s.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .filter((s) => { const k = `${chunks[s.i].doc_id}:${chunks[s.i].section}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, limit)
      .map((s) => ({ ...chunks[s.i], score: Number(s.score.toFixed(2)) }));
  }

  return { search, size: chunks.length, documents: [...new Map(chunks.map((c) => [c.doc_id, { id: c.doc_id, title: c.title, version: c.version, language: c.language }])).values()] };
}
