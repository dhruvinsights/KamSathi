import { memoryStore } from './memory.js';
import { firestoreStore } from './firestore.js';

export const COLLECTIONS = ['companies', 'sites', 'shifts', 'workers', 'machines', 'machine_events', 'tickets',
  'reassignments', 'notifications', 'audit', 'crm_links', 'counters', 'hr_requests', 'complaints', 'knowledge_docs'];

/** STORE=firestore (production) or STORE=memory (tests, offline demos). */
export function createStore(config) {
  if (config.store === 'firestore') {
    if (!config.firebaseProjectId) throw new Error('STORE=firestore needs FIREBASE_PROJECT_ID');
    return firestoreStore({ projectId: config.firebaseProjectId, prefix: config.firestorePrefix ?? '' });
  }
  return memoryStore();
}
