import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Flat, professional light theme: warm grey canvas, white glass surfaces, burnt orange for actions
 * and purple for anything "AI". No colour gradients. Every screen reads from here.
 */
export const colors = {
  bg: '#F6F4F1',
  bgTint: '#EFEBE6',
  surface: '#FFFFFF',
  surfaceAlt: '#EFEBE6',
  surfaceHi: '#EFEBE6',
  border: '#E6E1DB',
  borderStrong: '#C9C2BA',
  text: '#26221F',
  textSoft: '#4A433D',
  muted: '#756D65',
  placeholder: '#A39B93',

  primary: '#C94A14',
  primaryPressed: '#A63C0E',
  primarySoft: '#FADFD0',
  onPrimary: '#FFFFFF',

  // Accent stops (old names kept so existing components keep working).
  g1: '#C94A14', // orange
  g2: '#6B4FBB', // purple
  g3: '#54399C', // deep purple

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
  accent: '#C94A14',
  accentInk: '#FFFFFF',
  agent: '#6B4FBB',
  overlay: 'rgba(38,34,31,0.32)',
};

// Every stop is the same colour, so <LinearGradient> call sites render flat.
const flat = (c: string) => [c, c] as const;
export const gradients = {
  gemini: flat(colors.g2),
  geminiSoft: flat('#E9E3F7'),
  screen: [colors.bg, colors.bg, colors.bg] as const,
  primary: flat(colors.primary),
};

export const radius = { xs: 8, sm: 12, md: 16, lg: 24, xl: 32, pill: 999 };
export const space = (n: number) => n * 4;

/** DM Sans, loaded in App.tsx. Custom fonts ignore fontWeight on Android, so each weight is its own family. */
export const font = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
};

export const type = {
  display: { fontFamily: font.medium, fontSize: 34, lineHeight: 42, letterSpacing: -0.6 },
  title: { fontFamily: font.medium, fontSize: 26, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: font.medium, fontSize: 20, lineHeight: 28 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 25 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 25 },
  label: { fontFamily: font.medium, fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 17 },
  button: { fontFamily: font.medium, fontSize: 17, lineHeight: 24 },
} satisfies Record<string, TextStyle>;

const shadow = (y: number, blur: number, opacity: number, elevation: number): ViewStyle =>
  Platform.select({
    ios: { shadowColor: '#4A3F36', shadowOpacity: opacity, shadowRadius: blur, shadowOffset: { width: 0, height: y } },
    default: { elevation },
  }) as ViewStyle;

export const shadows = {
  card: shadow(6, 20, 0.07, 2),
  raised: shadow(10, 24, 0.12, 6),
  button: { ...shadow(8, 18, 0.3, 6), shadowColor: colors.primary } as ViewStyle,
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
