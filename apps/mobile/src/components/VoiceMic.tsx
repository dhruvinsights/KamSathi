import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Mic, MicOff } from 'lucide-react-native';
import { colors, gradients, shadows } from '../theme';

export type MicMood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

type Props = { mood: MicMood; level?: number; size?: number; onPress: () => void; label: string };

/**
 * The voice button. Listening: rings ripple with the user's voice level.
 * Thinking: a shimmer sweeps around. Speaking: a Gemini-gradient ring spins and breathes.
 */
export function VoiceMic({ mood, level = 0, size = 92, onPress, label }: Props) {
  const lvl = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(lvl, { toValue: mood === 'listening' ? Math.min(1, level * 1.6) : 0, speed: 40, bounciness: 2, useNativeDriver: true }).start();
  }, [level, mood, lvl]);

  useEffect(() => {
    const p = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: mood === 'speaking' ? 1100 : 2000, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    const s = Animated.loop(Animated.timing(spin, { toValue: 1, duration: mood === 'thinking' ? 1200 : 3600, easing: Easing.linear, useNativeDriver: true }));
    pulse.setValue(0); spin.setValue(0);
    if (mood !== 'idle' && mood !== 'muted' && mood !== 'error') { p.start(); s.start(); }
    return () => { p.stop(); s.stop(); };
  }, [mood, pulse, spin]);

  const box = size * 1.9;
  const ring = (i: number) => {
    const base = 1 + i * 0.22;
    return {
      opacity: Animated.add(
        pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35 - i * 0.08, 0] }),
        lvl.interpolate({ inputRange: [0, 1], outputRange: [0, 0.25] }),
      ),
      transform: [{ scale: Animated.add(
        pulse.interpolate({ inputRange: [0, 1], outputRange: [base, base + 0.35] }),
        lvl.interpolate({ inputRange: [0, 1], outputRange: [0, 0.3 + i * 0.1] }),
      ) }],
    };
  };
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const tint = mood === 'error' ? colors.danger : mood === 'speaking' ? colors.g2 : colors.g1;
  const active = mood !== 'idle' && mood !== 'error';

  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1, 2].map((i) => (
        <Animated.View key={i} pointerEvents="none"
          style={[styles.ring, { width: size, height: size, borderRadius: size / 2, borderColor: tint, backgroundColor: i === 0 ? `${tint}22` : 'transparent' }, ring(i)]} />
      ))}
      {active && (
        <Animated.View pointerEvents="none" style={[styles.spinWrap, { width: size + 18, height: size + 18, borderRadius: (size + 18) / 2, transform: [{ rotate }] }]}>
          <LinearGradient colors={mood === 'thinking' ? ['#FFFFFF00', colors.g1, '#FFFFFF00'] : [...gradients.gemini]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ flex: 1, borderRadius: (size + 18) / 2 }} />
        </Animated.View>
      )}
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={20}
        style={({ pressed }) => [shadows.button, { borderRadius: size / 2 }, pressed && { transform: [{ scale: 0.94 }] }]}>
        <LinearGradient colors={mood === 'error' ? [colors.danger, colors.danger] : mood === 'speaking' ? [...gradients.gemini] : gradients.primary}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.core, { width: size, height: size, borderRadius: size / 2 }]}>
          {mood === 'muted' ? <MicOff size={size * 0.38} color={colors.onPrimary} strokeWidth={1.8} /> : <Mic size={size * 0.38} color={colors.onPrimary} strokeWidth={1.8} />}
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderWidth: 2 },
  spinWrap: { position: 'absolute', padding: 3, opacity: 0.9 },
  core: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)' },
});
