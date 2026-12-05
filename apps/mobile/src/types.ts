export type Lang = 'hi' | 'en' | 'hinglish' | 'mr' | 'gu' | 'bn' | 'ta' | 'te' | 'kn' | 'ml' | 'pa' | 'or' | 'ur'
  | 'as' | 'brx' | 'doi' | 'ks' | 'kok' | 'mai' | 'mni' | 'ne' | 'sa' | 'sat' | 'sd'
  | 'ar' | 'de' | 'es' | 'fr' | 'id' | 'it' | 'ja' | 'ko' | 'nl' | 'pl' | 'pt' | 'ru' | 'th' | 'tr' | 'vi' | 'zh';
export type AvatarKind = 'male' | 'female';

export type Worker = {
  id: string;
  name: string;
  role: 'operator' | 'supervisor' | 'technician';
  department: string;
  preferred_language: Lang;
  spoken_languages?: Lang[];
  site_id?: string;
  shift_id?: string;
  avatar?: AvatarKind | null;
};

export type Receipt = {
  action: string;
  ticket_id?: string;
  request_id?: string;
  complaint_id?: string;
  anonymous?: boolean;
  type?: string;
  notification_id?: number;
  machine?: string;
  from_machine?: string;
  to_machine?: string | null;
  priority?: string;
  severity?: string;
  recurring?: boolean;
  /** Set when a repeat report was added to an existing record instead of creating a duplicate. */
  report_count?: number;
  duplicate_of_existing?: boolean;
  linked_previous_incident?: boolean;
  linked_ticket_ids?: string[];
  assigned_team?: string;
  assignee?: string | null;
  supervisor?: string;
  supervisor_notified?: boolean;
  status: string;
  awaiting?: string | null;
  policy_ref?: string;
  worker_confirmed?: boolean;
  crm_record?: { provider: string; label: string; number: string };
};

export type Ticket = {
  id: string;
  machine_id: string;
  machine_name?: string;
  description: string;
  priority: string;
  status: string;
  recurring: boolean;
  linked_ticket_ids: string[];
  assignee_name?: string | null;
  created_at: string;
  updated_at: string;
  history?: { status: string; note: string | null; actor_id: string | null; at: string }[];
};

export type ServerEvent =
  | { type: 'ready'; session_id: string; worker: Worker; model: string }
  | { type: 'transcript'; role: 'user' | 'agent'; text: string; final: boolean }
  | { type: 'tool_call'; id?: string; name: string; args: Record<string, unknown>; action: boolean }
  | { type: 'tool_result'; id?: string; name: string; ok: boolean; error?: string | null; receipt?: Receipt | null }
  | { type: 'receipt'; receipt: Receipt }
  | { type: 'language'; language: Lang }
  | { type: 'emergency'; steps: string[]; call: string }
  | { type: 'interrupted' }
  | { type: 'turn_complete' }
  | { type: 'error'; code: string; message: string };

export type Message = { id: string; role: 'user' | 'agent'; text: string; final: boolean };

export type TimelineItem = {
  id: string;
  name: string;
  state: 'running' | 'ok' | 'failed';
  error?: string | null;
  at: number;
};
