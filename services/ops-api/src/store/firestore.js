/**
 * Firestore document store (production). Queries use single-field filters only, so no composite
 * indexes are needed; ordering beyond that happens in memory on small result sets.
 */
import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

export function firestoreStore({ projectId, prefix = '' }) {
  const app = getApps().find((a) => a.name === 'kamsathi-db')
    ?? initializeApp({ credential: applicationDefault(), projectId }, 'kamsathi-db');
  const db = getFirestore(app);
  try { db.settings({ ignoreUndefinedProperties: true }); } catch { /* already set */ }
  const ref = (c) => db.collection(prefix + c);

  const wrap = (tx) => ({
    async get(c, id) { const s = tx ? await tx.get(ref(c).doc(id)) : await ref(c).doc(id).get(); return s.exists ? { id: s.id, ...s.data() } : null; },
    async set(c, id, data) { if (tx) tx.set(ref(c).doc(id), data); else await ref(c).doc(id).set(data); },
    async update(c, id, patch) { if (tx) tx.update(ref(c).doc(id), patch); else await ref(c).doc(id).update(patch); },
  });

  const base = wrap(null);
  return {
    kind: 'firestore',
    ...base,
    async add(c, data) { return (await ref(c).add(data)).id; },
    async delete(c, id) { await ref(c).doc(id).delete(); },
    async query(c, where = [], { orderBy, limit } = {}) {
      let q = ref(c);
      for (const [f, op, v] of where) q = q.where(f, op, v);
      // Ordering on a field other than the filter needs a composite index; order in memory instead.
      if (orderBy && where.length === 0) q = q.orderBy(orderBy[0], orderBy[1] ?? 'asc');
      if (limit && (where.length === 0 || !orderBy)) q = q.limit(limit);
      let rows = (await q.get()).docs.map((d) => ({ id: d.id, ...d.data() }));
      if (orderBy && where.length) {
        const [f, dir = 'asc'] = orderBy;
        rows.sort((a, b) => (a[f] < b[f] ? -1 : a[f] > b[f] ? 1 : 0) * (dir === 'desc' ? -1 : 1));
        if (limit) rows = rows.slice(0, limit);
      }
      return rows;
    },
    /** fn receives a store whose get/set/update run inside a Firestore transaction (reads first). */
    async transaction(fn) {
      return db.runTransaction(async (tx) => fn({ ...this, ...wrap(tx) }));
    },
    async nextNumber(name, start) {
      const r = ref('counters').doc(name);
      return db.runTransaction(async (tx) => {
        const s = await tx.get(r);
        const next = s.exists ? s.data().value + 1 : start;
        tx.set(r, { value: next });
        return next;
      });
    },
    async isEmpty(c) { return (await ref(c).limit(1).get()).empty; },
    async clear(collections) {
      for (const c of collections) {
        for (;;) {
          const snap = await ref(c).limit(400).get();
          if (snap.empty) break;
          const batch = db.batch();
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
    },
    FieldValue,
  };
}
