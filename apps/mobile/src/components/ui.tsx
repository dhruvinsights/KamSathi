import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { forwardRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputInstance, type TextInputProps, type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { colors, gradients, radius, shadows, space, type, font } from '../theme';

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

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  busy?: boolean;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', disabled, busy, icon: Icon, style }: ButtonProps) {
  const off = disabled || busy;
  const fg = variant === 'primary' ? colors.onPrimary : colors.primary;
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && [styles.btnPrimary, shadows.button],
        variant === 'secondary' && styles.btnSecondary,
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
        off && { opacity: 0.5 },
        style,
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : (
        <View style={styles.btnInner}>
          {Icon && <Icon size={20} color={fg} strokeWidth={2} />}
          <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({ icon: Icon, onPress, label, size = 48, tone = 'plain', disabled }: {
  icon: LucideIcon; onPress: () => void; label: string; size?: number; tone?: 'plain' | 'primary' | 'danger'; disabled?: boolean;
}) {
  const bg = tone === 'primary' ? colors.primary : 'rgba(255,255,255,0.82)';
  const fg = tone === 'primary' ? colors.onPrimary : tone === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      style={({ pressed }) => [
        styles.iconBtn, shadows.card,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        pressed && { transform: [{ scale: 0.94 }] },
        disabled && { opacity: 0.4 },
      ]}>
      <Icon size={size * 0.42} color={fg} strokeWidth={1.9} />
    </Pressable>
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

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <LinearGradient colors={gradients.gemini} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.onPrimary, fontFamily: font.bold, fontSize: size * 0.36 }}>{initials(name)}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  btn: { height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(6), overflow: 'visible' },
  btnPrimary: { backgroundColor: colors.primary, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)' },
  btnSecondary: { backgroundColor: 'rgba(255,255,255,0.78)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.95)' },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnText: { ...type.button },
  iconBtn: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.95)' },
  fieldLabel: { ...type.label, color: colors.textSoft },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: radius.lg, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.95)',
  },
  fieldFocused: { borderColor: colors.primary, backgroundColor: colors.surface },
  input: { flex: 1, ...type.body, color: colors.text, paddingVertical: 12 },
  fieldError: { ...type.caption, color: colors.danger },
  chip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.95)',
  },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  chipText: { ...type.label, color: colors.textSoft },
  card: { backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: radius.lg, padding: 16 },
  notice: { borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 12 },
});
