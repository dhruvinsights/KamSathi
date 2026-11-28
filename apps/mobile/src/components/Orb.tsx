import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { art } from '../assets';
import { colors } from '../theme';

export type OrbMood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

type Props = { size: number; mood?: OrbMood; level?: number };

/** Glossy 3D orb (team artwork). Breathes when idle, pulses while thinking, swells with the voice level. */
export function Orb({ size, mood = 'idle', level = 0 }: Props) {
  const breathe = useRef(new Animated.Value(0)).current;
  const lvl = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const dur = mood === 'speaking' ? 700 : mood === 'thinking' ? 900 : mood === 'listening' ? 1400 : 2600;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [mood, breathe]);

  useEffect(() => {
    Animated.spring(lvl, { toValue: mood === 'muted' ? 0 : level, speed: 30, bounciness: 2, useNativeDriver: true }).start();
  }, [level, mood, lvl]);

  const amp = mood === 'speaking' ? 0.06 : mood === 'idle' || mood === 'muted' ? 0.025 : 0.04;
  const scale = Animated.add(
    breathe.interpolate({ inputRange: [0, 1], outputRange: [1 - amp, 1 + amp] }),
    lvl.interpolate({ inputRange: [0, 1], outputRange: [0, 0.14], extrapolate: 'clamp' }),
  );
  const glow = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.75] });
  const tint = mood === 'error' ? colors.danger : mood === 'speaking' ? colors.g2 : colors.g1;

  return (
    <View style={{ width: size * 1.35, height: size * 1.35, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
      <Animated.View style={[styles.glow, { width: size * 1.1, height: size * 1.1, borderRadius: size, backgroundColor: tint, opacity: glow }]} />
      {/* Size on a plain View; the animated view carries only native-safe transforms. */}
      <View style={{ width: size, height: size }}>
        <Animated.Image source={art.orb} style={[StyleSheet.absoluteFill, { width: size, height: size, transform: [{ scale }] },
          mood === 'muted' && { opacity: 0.55 }]} accessibilityElementsHidden />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', shadowColor: '#8B73D0', shadowOpacity: 0.6, shadowRadius: 40, shadowOffset: { width: 0, height: 0 }, transform: [{ scale: 0.8 }] },
});
