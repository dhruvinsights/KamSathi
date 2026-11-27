import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { colors } from '../theme';

export type OrbMood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

type Props = { size: number; mood?: OrbMood; level?: number };

/** Glassy Gemini-gradient sphere. Breathes when idle, swirls when thinking, swells with the voice level. */
export function Orb({ size, mood = 'idle', level = 0 }: Props) {
  const breathe = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const lvl = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const dur = mood === 'speaking' ? 700 : mood === 'listening' ? 1400 : 2600;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [mood, breathe]);

  useEffect(() => {
    spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, {
      toValue: 1, duration: mood === 'thinking' ? 1800 : 14000, easing: Easing.linear, useNativeDriver: true,
    }));
    loop.start();
    return () => loop.stop();
  }, [mood, spin]);

  useEffect(() => {
    Animated.spring(lvl, { toValue: mood === 'muted' ? 0 : level, speed: 30, bounciness: 2, useNativeDriver: true }).start();
  }, [level, mood, lvl]);

  const amp = mood === 'speaking' ? 0.06 : mood === 'idle' || mood === 'muted' ? 0.025 : 0.04;
  const scale = Animated.add(
    breathe.interpolate({ inputRange: [0, 1], outputRange: [1 - amp, 1 + amp] }),
    lvl.interpolate({ inputRange: [0, 1], outputRange: [0, 0.14], extrapolate: 'clamp' }),
  );
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const glow = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.9] });
  const tint = mood === 'error' ? colors.danger : mood === 'muted' ? '#9AA6C6' : null;

  return (
    <View style={{ width: size * 1.35, height: size * 1.35, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: glow }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="glow" cx="50" cy="52" r="50" gradientUnits="userSpaceOnUse">
              <Stop offset="0.45" stopColor={tint ?? colors.g2} stopOpacity={0.35} />
              <Stop offset="1" stopColor={tint ?? colors.g1} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r="50" fill="url(#glow)" />
        </Svg>
      </Animated.View>

      {/* Size lives on a plain View; the animated view carries only native-safe transforms. */}
      <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="body" cx="36" cy="30" r="72" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#E9E4FF" />
              <Stop offset="0.35" stopColor={tint ?? '#9FB4FF'} />
              <Stop offset="0.72" stopColor={tint ?? '#6F8DF7'} />
              <Stop offset="1" stopColor={tint ?? '#7A64D8'} />
            </RadialGradient>
            <LinearGradient id="rose" x1="30" y1="20" x2="90" y2="95" gradientUnits="userSpaceOnUse">
              <Stop offset="0.45" stopColor={colors.g3} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.g3} stopOpacity={tint ? 0 : 0.55} />
            </LinearGradient>
            <RadialGradient id="shine" cx="34" cy="26" r="24" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r="48" fill="url(#body)" />
          <Circle cx="50" cy="50" r="48" fill="url(#rose)" />
          <Ellipse cx="36" cy="28" rx="22" ry="16" fill="url(#shine)" />
        </Svg>
        {/* silky swirl lines */}
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Path d="M10 46 C26 20, 62 12, 90 34" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.9} fill="none" />
            <Path d="M8 54 C30 30, 66 24, 92 44" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={0.7} fill="none" />
            <Path d="M14 70 C36 56, 70 58, 90 72" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={0.7} fill="none" />
            <Path d="M50 3 C70 18, 78 50, 62 96" stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={0.6} fill="none" />
          </Svg>
        </Animated.View>
      </Animated.View>
      </View>
    </View>
  );
}
