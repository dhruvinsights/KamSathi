import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { art } from '../assets';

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

  // The artwork's sphere fills the middle half of the image, so it is drawn at twice `size`:
  // `size` is the visible sphere's diameter, and the box leaves room for breathing.
  const box = size * 1.16;
  const img = size * 2;
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
      <Animated.View style={{ position: 'absolute', width: img, height: img, left: (box - img) / 2, top: (box - img) / 2, transform: [{ scale }] }}>
        <Animated.Image source={art.orb} style={[{ width: img, height: img }, mood === 'muted' && { opacity: 0.55 }]} accessibilityElementsHidden />
      </Animated.View>
    </View>
  );
}

