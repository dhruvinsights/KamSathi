/**
 * In-memory document store with Firestore-like semantics. Used by tests, the evaluation harness
 * and offline demos. Documents are deep-copied on every read and write, like a real database.
 */
const clone = (v) => (v === undefined ? undefined : structuredClone(v));

export function memoryStore() {
  const cols = new Map();
  const col = (name) => { if (!cols.has(name)) cols.set(name, new Map()); return cols.get(name); };
  let autoId = 0;
  let chain = Promise.resolve();

  const match = (doc, [field, op, value]) => {
    const v = doc[field];
    switch (op) {
      case '==': return v === value;
      case '!=': return v !== value;
      case 'in': return value.includes(v);
      case 'array-contains': return Array.isArray(v) && v.includes(value);
      case '>=': return v >= value;
      case '<=': return v <= value;
      case '>': return v > value;
      case '<': return v < value;
      default: throw new Error(`unsupported operator ${op}`);
    }
  };

  const api = {
    kind: 'memory',
    async get(c, id) { const d = col(c).get(id); return d ? { id, ...clone(d) } : null; },
    async set(c, id, data) { col(c).set(id, clone(data)); },
    async update(c, id, patch) {
      const cur = col(c).get(id);
      if (!cur) throw new Error(`not_found: ${c}/${id}`);
      col(c).set(id, { ...cur, ...clone(patch) });
    },
    async add(c, data) { const id = `${Date.now().toString(36)}${(autoId++).toString(36).padStart(4, '0')}`; col(c).set(id, clone(data)); return id; },
    async delete(c, id) { col(c).delete(id); },
    async query(c, where = [], { orderBy, limit } = {}) {
      let rows = [...col(c).entries()].map(([id, d]) => ({ id, ...clone(d) })).filter((d) => where.every((w) => match(d, w)));
      if (orderBy) {
        const [f, dir = 'asc'] = orderBy;
        rows.sort((a, b) => (a[f] < b[f] ? -1 : a[f] > b[f] ? 1 : 0) * (dir === 'desc' ? -1 : 1));
      }
      return limit ? rows.slice(0, limit) : rows;
    },
    /** Serialised transactions: good enough for a single process. */
    async transaction(fn) {
      const run = chain.then(() => fn(api));
      chain = run.catch(() => {});
      return run;
    },
    async nextNumber(name, start) {
      return api.transaction(async () => {
        const cur = col('counters').get(name)?.value ?? start - 1;
        col('counters').set(name, { value: cur + 1 });
        return cur + 1;
      });
    },
    async isEmpty(c) { return col(c).size === 0; },
    async clear() { cols.clear(); },
  };
  return api;
}
