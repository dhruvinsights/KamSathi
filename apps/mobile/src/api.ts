import { OPS_URL } from './config';
import type { Lang, Ticket, Worker } from './types';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (init.token) headers.authorization = `Bearer ${init.token}`;
  let res: Response;
  try {
    res = await fetch(`${OPS_URL}${path}`, { ...init, headers: { ...headers, ...(init.headers as object) } });
  } catch {
    throw new ApiError(0, 'network', 'Cannot reach KamSathi server');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'error', body.message ?? res.statusText);
  return body as T;
}

export type DemoProfile = Pick<Worker, 'id' | 'name' | 'role' | 'department' | 'preferred_language'>;

export type SignupOptions = {
  sites: { id: string; name: string; city: string }[];
  shifts: { id: string; name: string; starts_at: string; ends_at: string }[];
  departments: string[];
};
export type SignupInput = {
  worker_id: string; name: string; phone: string; department: string; site_id: string; shift_id: string;
  preferred_language: Lang; pin?: string;
};

export const api = {
  signupOptions: () => request<SignupOptions>('/v1/auth/signup-options'),
  signup: (input: SignupInput, token?: string) =>
    request<{ worker_id: string; status: 'pending' }>('/v1/auth/signup', { method: 'POST', body: JSON.stringify(input), token }),
  session: (token: string) => request<{ worker: Worker }>('/v1/auth/session', { token }),
  demoProfiles: () => request<DemoProfile[]>('/v1/auth/demo-profiles'),
  login: (worker_id: string, pin: string) =>
    request<{ token: string; worker: Worker }>('/v1/auth/login', { method: 'POST', body: JSON.stringify({ worker_id, pin }) }),
  context: (token: string) => request<{ worker: Worker; assigned_machines: { id: string; name: string; status: string }[]; shift: { name: string }; site: { name: string } }>('/v1/me/context', { token }),
  tickets: (token: string) => request<Ticket[]>('/v1/tickets', { token }),
  ticket: (token: string, id: string) => request<Ticket>(`/v1/tickets/${id}`, { token }),
  reassignments: (token: string) => request<{ id: string; status: string; from_machine_id: string; to_machine_id: string | null; created_at: string }[]>('/v1/reassignments', { token }),
  notifications: (token: string) => request<{ id: number; message: string; severity: string; created_at: string; ref_id: string | null }[]>('/v1/notifications', { token }),
};
