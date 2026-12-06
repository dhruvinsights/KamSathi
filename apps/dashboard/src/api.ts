export const OPS_URL = (import.meta.env.VITE_OPS_URL ?? `${location.protocol}//${location.hostname}:8090`).replace(/\/$/, '');

export type Ticket = {
  id: string; worker_id: string; machine_id: string; description: string; priority: string; status: string;
  recurring: boolean; linked_ticket_ids: string[]; language: string | null; created_at: string; updated_at: string;
  report_count?: number;
  assignee_id: string | null;
};
export type Reassignment = {
  id: string; worker_id: string; from_machine_id: string; to_machine_id: string | null; reason: string;
  status: string; decision_reason: string | null; created_at: string;
};
export type AuditRow = {
  id: number; at: string; session_id: string | null; worker_id: string | null; actor: string; action: string;
  input: Record<string, unknown> | null; outcome: string; result: Record<string, unknown> | null; latency_ms: number | null; language: string | null;
  trace_id?: string | null; parent_span_id?: string | null;
};
export type Metrics = {
  sessions: number; actions_completed: number; actions_attempted: number; unconfirmed_actions_blocked: number;
  avg_seconds_to_ticket: number | null; recurring_tickets: number;
  tickets_by_status: { status: string; n: number }[];
  voice_tickets_by_language: { language: string; n: number }[];
  tool_calls_by_outcome: { outcome: string; n: number }[];
};
export type Machine = { id: string; name: string; status: string; assigned_worker_id: string | null };
export type Signup = { id: string; name: string; phone: string | null; department: string; shift_id: string; preferred_language: string; spoken_languages?: string[]; created_at: string | null };
export type Worker = {
  id: string; name: string; role: string; department: string; shift_id: string; preferred_language: string;
  spoken_languages?: string[]; skills: string[]; supervisor_id: string | null; status: string; email: string | null;
};
export type HrRequest = {
  id: string; worker_id: string; worker_name: string | null; type: string; type_label: string; leave_type: string | null;
  from_date: string | null; to_date: string | null; days: number | null; details: string; status: string;
  decision_note: string | null; language: string | null; created_at: string;
};
export type Complaint = {
  id: string; category: string; category_label: string; details: string; anonymous: boolean; worker_id: string | null;
  worker_name: string | null; priority: string; status: string; resolution: string | null; language: string | null; created_at: string;
};
export type Workspace = { company: { id: string; name: string } | null; chat_connected: boolean; chat_source: 'company' | 'server' | null; chat_space: string | null };
export type Notification = { id: number; message: string; severity: string; created_at: string; ref_id: string | null };

/**
 * Explore mode: visitors without a company workspace see a realistic sample plant. Reads come from a bundled
 * snapshot; anything that would change data opens the plans screen instead.
 */
let demo = false;
export const isDemo = () => demo;
export const setDemo = (on: boolean) => { demo = on; };
export const LOCKED = 'kamsathi:locked';
export const askToUpgrade = () => window.dispatchEvent(new Event(LOCKED));
let sample: Record<string, unknown> | null = null;

export async function call<T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> {
  if (demo) {
    if ((init.method ?? 'GET').toUpperCase() !== 'GET') {
      askToUpgrade();
      throw Object.assign(new Error('Available once your company workspace is live'), { status: 402, code: 'demo_locked' });
    }
    sample ??= (await import('./demo-data.json')).default as Record<string, unknown>;
    return (sample[path.split('?')[0]] ?? []) as T;
  }
  const res = await fetch(`${OPS_URL}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.message ?? res.statusText), { status: res.status, code: body.error as string | undefined });
  return body as T;
}
