import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { forwardRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputInstance, type TextInputProps, type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { colors, gloss, glow, gradients, radius, shadows, space, type, font } from '../theme';
import { art } from '../assets';
import type { AvatarKind } from '../types';

/** Soft blue wash at the top of every screen, like the Gemini app. */
/** `underStatusBar`: the screen's background (video, orb) runs edge to edge; only the content is inset. */
export function ScreenBg({ children, style, underStatusBar }: { children: ReactNode; style?: StyleProp<ViewStyle>; underStatusBar?: boolean }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[{ flex: 1, backgroundColor: colors.bg }, underStatusBar && { paddingTop: top }, style]}>
      <LinearGradient colors={gradients.screen} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      {children}
    </View>
  );
}

type Tone = keyof typeof gloss;

/**
 * Glossy 3D fill: vertical gradient, thin light rim, soft highlight across the top half, and a glow of
 * its own colour underneath. Used by primary buttons, the mic and send.
 */
export function Gloss({ tone = 'indigo', radius: r, style, children }: { tone?: Tone; radius: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const g = gloss[tone];
  const glassy = tone === 'glass';
  return (
    <View style={[glassy ? shadows.glass : glow(g.glow), { borderRadius: r, backgroundColor: g.fill[1] }, style]}>
      <LinearGradient colors={g.fill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={[styles.glossFill, { borderRadius: r, borderColor: glassy ? '#FFFFFF' : 'rgba(255,255,255,0.45)' }]}>
        <LinearGradient pointerEvents="none" colors={glassy ? ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'] : ['rgba(255,255,255,0.32)', 'rgba(255,255,255,0)']}
          style={[styles.glossShine, { borderTopLeftRadius: r, borderTopRightRadius: r }]} />
        {children}
      </LinearGradient>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'sos';
  disabled?: boolean;
  busy?: boolean;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', disabled, busy, icon: Icon, style }: ButtonProps) {
  const off = disabled || busy;
  const solid = variant === 'primary' || variant === 'sos';
  const fg = solid ? colors.onPrimary : colors.text;
  const content = busy ? <ActivityIndicator color={fg} /> : (
    <View style={styles.btnInner}>
      {Icon && <Icon size={20} color={fg} strokeWidth={1.9} />}
      <Text style={[styles.btnText, { color: fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }, off && { opacity: 0.5 }, style]}>
      {variant === 'ghost'
        ? <View style={[styles.btnFill, { height: 48 }]}>{content}</View>
        : <Gloss tone={variant === 'sos' ? 'danger' : variant === 'secondary' ? 'glass' : 'indigo'} radius={radius.pill}><View style={styles.btnFill}>{content}</View></Gloss>}
    </Pressable>
  );
}

/** Round control: white glass by default, glossy indigo for the main action. */
export function IconButton({ icon: Icon, onPress, label, size = 48, tone = 'plain', disabled }: {
  icon: LucideIcon; onPress: () => void; label: string; size?: number; tone?: 'plain' | 'primary' | 'danger'; disabled?: boolean;
}) {
  const fg = tone === 'primary' ? colors.onPrimary : tone === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      style={({ pressed }) => [{ width: size, height: size }, pressed && { transform: [{ scale: 0.94 }] }, disabled && { opacity: 0.4 }]}>
      <Gloss tone={tone === 'primary' ? 'indigo' : 'glass'} radius={size / 2} style={{ width: size, height: size }}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={size * 0.4} color={fg} strokeWidth={1.7} />
        </View>
      </Gloss>
    </Pressable>
  );
}

/** Pressed-in surface (the ask box): slightly darker than the canvas with a soft inner shade at the top. */
export function Sunken({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sunken, style]}>
      <LinearGradient pointerEvents="none" colors={['rgba(31,34,48,0.07)', 'rgba(31,34,48,0)']} style={styles.sunkenShade} />
      {children}
    </View>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string | null; secureToggle?: boolean; icon?: LucideIcon };

export const Field = forwardRef<TextInputInstance, FieldProps>(function Field({ label, error, secureToggle, icon: Icon, style, ...rest }, ref) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secureToggle);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.field, focused && styles.fieldFocused, !!error && { borderColor: colors.danger }]}>
        {Icon && <Icon size={20} color={focused ? colors.primary : colors.muted} strokeWidth={1.8} />}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={label}
          {...rest}
          style={[styles.input, style]}
          secureTextEntry={secureToggle ? hidden : rest.secureTextEntry}
          onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
        />
        {secureToggle && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={12} accessibilityRole="button" accessibilityLabel={hidden ? 'Show PIN' : 'Hide PIN'}>
            {hidden ? <Eye size={20} color={colors.muted} /> : <EyeOff size={20} color={colors.muted} />}
          </Pressable>
        )}
      </View>
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
});

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'radio' : undefined} accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && { opacity: 0.85 }]}>
      <Text style={[styles.chipText, selected && { color: colors.primary }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, shadows.card, style]}>{children}</View>;
}

export function Notice({ tone, text }: { tone: 'error' | 'info' | 'ok'; text: string }) {
  const c = tone === 'error' ? [colors.dangerBg, colors.danger] : tone === 'ok' ? [colors.okBg, colors.ok] : [colors.primarySoft, colors.primary];
  return (
    <View style={[styles.notice, { backgroundColor: c[0] }]} accessibilityRole="alert">
      <Text style={[type.label, { color: c[1] }]}>{text}</Text>
    </View>
  );
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((n) => n[0]!.toUpperCase()).join('');

/** Profile picture: the chosen 3D avatar, or initials when none is set. */
export function Avatar({ name, size = 48, kind }: { name: string; size?: number; kind?: AvatarKind | null }) {
  if (kind) {
    return (
      <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surface }, shadows.glass]}>
        <Image source={kind === 'female' ? art.avatarFemale : art.avatarMale} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: '#FFFFFF' }}
          accessibilityIgnoresInvertColors accessibilityLabel={name} />
      </View>
    );
  }
  return (
    <LinearGradient colors={gradients.gemini} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.onPrimary, fontFamily: font.bold, fontSize: size * 0.36 }}>{initials(name)}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  glossFill: { borderWidth: 1, overflow: 'hidden' },
  glossShine: { position: 'absolute', left: 0, right: 0, top: 0, height: '55%' },
  btnFill: { height: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(6) },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnText: { ...type.button },
  sunken: { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, borderWidth: 1, borderColor: '#E3E6EE', overflow: 'hidden' },
  sunkenShade: { position: 'absolute', left: 0, right: 0, top: 0, height: 14 },
  fieldLabel: { ...type.label, color: colors.textSoft },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 16,
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  fieldFocused: { borderColor: colors.primary, backgroundColor: colors.surface },
  input: { flex: 1, ...type.body, color: colors.text, paddingVertical: 12 },
  fieldError: { ...type.caption, color: colors.danger },
  chip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: '#EEF0F5', ...shadows.card,
  },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  chipText: { ...type.label, color: colors.textSoft },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16 },
  notice: { borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 12 },
});
