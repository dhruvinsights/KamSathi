export const colors = {
  bg: '#0B0F14',
  surface: '#131A23',
  surfaceHi: '#1B2430',
  border: '#263142',
  text: '#F3F6F9',
  muted: '#8B98AA',
  accent: '#FFB020', // safety amber
  accentInk: '#1A1200',
  agent: '#4DA3FF',
  ok: '#2FD37A',
  warn: '#FFB020',
  danger: '#FF4D4F',
  dangerBg: '#3A0D10',
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };
export const space = (n: number) => n * 4;

export const priorityColor: Record<string, string> = {
  critical: colors.danger,
  high: '#FF7A45',
  medium: colors.accent,
  low: colors.muted,
};

export const statusColor: Record<string, string> = {
  open: colors.accent,
  assigned: colors.agent,
  in_progress: colors.agent,
  resolved: colors.ok,
  closed: colors.muted,
  approved: colors.ok,
  pending_supervisor: colors.accent,
  rejected: colors.danger,
  delivered: colors.ok,
};
