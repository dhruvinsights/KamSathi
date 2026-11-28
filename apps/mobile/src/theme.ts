import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Clean light theme: cool off-white canvas, white glass surfaces, glossy indigo for actions and the
 * voice (it matches the orb), and safety orange used only for SOS. Every screen reads from here.
 */
export const colors = {
  bg: '#F7F8FC',
  bgTint: '#EEF0F6',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF0F5',
  surfaceHi: '#EEF0F6',
  border: '#E5E8EF',
  borderStrong: '#C9CEDA',
  text: '#1F2230',
  textSoft: '#4A4F63',
  muted: '#7A8094',
  placeholder: '#A3A8B8',

  primary: '#4F5BF0', // indigo: actions, voice, links
  primaryPressed: '#3E49D6',
  primarySoft: '#E8EAFE',
  onPrimary: '#FFFFFF',

  orange: '#FF6B1F', // safety orange: SOS only
  orangeSoft: '#FFEDE2',

  // Accent stops (old names kept so existing components keep working).
  g1: '#4F5BF0',
  g2: '#7C6CF2',
  g3: '#5A4BD1',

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
  accent: '#4F5BF0',
  accentInk: '#FFFFFF',
  agent: '#4F5BF0',
  overlay: 'rgba(31,34,48,0.32)',
};

/** Glossy "3D glass" fills: top-to-bottom gradient, light rim, top highlight and a glow of the same colour. */
export const gloss = {
  indigo: { fill: ['#7682FF', '#4553EC'] as const, glow: '#4F5BF0' },
  orange: { fill: ['#FFA060', '#FF6A1F'] as const, glow: '#FF7A2E' },
  danger: { fill: ['#F0625C', '#C5221F'] as const, glow: '#C5221F' },
  glass: { fill: ['#FFFFFF', '#EEF0F6'] as const, glow: '#8C93B0' },
};

// Every stop is the same colour, so <LinearGradient> call sites render flat.
const flat = (c: string) => [c, c] as const;
export const gradients = {
  gemini: flat(colors.g2),
  geminiSoft: flat('#ECEBFD'),
  screen: [colors.bg, colors.bg, colors.bg] as const,
  primary: flat(colors.primary),
};

export const radius = { xs: 8, sm: 12, md: 16, lg: 24, xl: 32, pill: 999 };
export const space = (n: number) => n * 4;

/**
 * DM Sans, loaded in App.tsx. Custom fonts ignore fontWeight on Android, so each weight is its own family.
 * Android note: a short label in a container that sizes to its text can be measured a little too narrow
 * for Indian scripts, dropping the last word. Such labels set numberOfLines={1}.
 */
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
  card: { ...shadow(8, 24, 0.07, 2), shadowColor: '#5B6280' } as ViewStyle,
  raised: { ...shadow(10, 28, 0.12, 6), shadowColor: '#5B6280' } as ViewStyle,
  button: { ...shadow(8, 16, 0.42, 6), shadowColor: colors.primary } as ViewStyle,
  glass: { ...shadow(6, 14, 0.16, 3), shadowColor: '#5B6280' } as ViewStyle,
};

/** Soft coloured glow under a glossy control (iOS); Android falls back to elevation. */
export const glow = (color: string, strength = 0.42): ViewStyle =>
  Platform.select({ ios: { shadowColor: color, shadowOpacity: strength, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } }, default: { elevation: 6 } }) as ViewStyle;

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
