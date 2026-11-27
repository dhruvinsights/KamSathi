import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Light theme in the spirit of Google's Gemini app: near-white canvas, white cards,
 * Google blue for actions and a blue → violet → rose gradient for anything "AI".
 * Every screen reads from here; no literal colors in screens.
 */
export const colors = {
  bg: '#F8FAFD',
  bgTint: '#EAF1FD',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F4F9',
  surfaceHi: '#F0F4F9',
  border: '#E3E8EF',
  borderStrong: '#C4CBD6',
  text: '#1F1F1F',
  textSoft: '#444746',
  muted: '#747775',
  placeholder: '#9AA0A6',

  primary: '#0B57D0',
  primaryPressed: '#0842A0',
  primarySoft: '#D3E3FD',
  onPrimary: '#FFFFFF',

  // Gemini-style gradient stops.
  g1: '#4285F4',
  g2: '#9B72CB',
  g3: '#D96570',

  // Google brand accents (used sparingly).
  gBlue: '#4285F4',
  gRed: '#EA4335',
  gYellow: '#FBBC04',
  gGreen: '#34A853',

  ok: '#188038',
  okBg: '#E6F4EA',
  warn: '#B06000',
  warnBg: '#FEF7E0',
  danger: '#C5221F',
  dangerBg: '#FCE8E6',

  // Legacy aliases still read by older components.
  accent: '#0B57D0',
  accentInk: '#FFFFFF',
  agent: '#9B72CB',
  overlay: 'rgba(31,31,31,0.32)',
};

export const gradients = {
  gemini: [colors.g1, colors.g2, colors.g3] as const,
  geminiSoft: ['#DCE7FD', '#ECE3F7', '#F9E3E6'] as const,
  screen: ['#EAF1FD', '#F8FAFD', '#F8FAFD'] as const,
  primary: ['#1A73E8', '#0B57D0'] as const,
};

export const radius = { xs: 8, sm: 12, md: 16, lg: 24, xl: 32, pill: 999 };
export const space = (n: number) => n * 4;

export const type = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '600', letterSpacing: -0.6 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '600', letterSpacing: -0.3 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  button: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
} satisfies Record<string, TextStyle>;

const shadow = (y: number, blur: number, opacity: number, elevation: number): ViewStyle =>
  Platform.select({
    ios: { shadowColor: '#3C4A6B', shadowOpacity: opacity, shadowRadius: blur, shadowOffset: { width: 0, height: y } },
    default: { elevation },
  }) as ViewStyle;

export const shadows = {
  card: shadow(6, 18, 0.08, 2),
  raised: shadow(10, 24, 0.12, 6),
  button: shadow(8, 16, 0.28, 6),
};

export const priorityColor: Record<string, string> = {
  critical: colors.danger,
  high: '#D93025',
  medium: colors.warn,
  low: colors.muted,
};

export const statusColor: Record<string, string> = {
  open: colors.warn,
  assigned: colors.primary,
  in_progress: colors.primary,
  resolved: colors.ok,
  closed: colors.muted,
  approved: colors.ok,
  pending_supervisor: colors.warn,
  rejected: colors.danger,
  delivered: colors.ok,
};
