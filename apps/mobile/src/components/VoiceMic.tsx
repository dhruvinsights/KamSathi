import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Mic, MicOff } from 'lucide-react-native';
import { colors } from '../theme';
import { Gloss } from './ui';

export type MicMood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

type Props = { mood: MicMood; level?: number; size?: number; onPress: () => void; label: string };

/**
 * The voice button: a glossy disc sitting in a soft, pressed-in well. Calm by design: the well
 * swells gently with the voice level and one soft ring breathes while KamSathi listens or speaks.
 */
export function VoiceMic({ mood, level = 0, size = 92, onPress, label }: Props) {
  const lvl = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(lvl, { toValue: mood === 'listening' ? Math.min(1, level * 1.5) : 0, speed: 24, bounciness: 0, useNativeDriver: true }).start();
  }, [level, mood, lvl]);

  useEffect(() => {
    breathe.setValue(0);
    if (mood === 'idle' || mood === 'muted' || mood === 'error') return;
    const dur = mood === 'speaking' ? 1400 : mood === 'thinking' ? 1000 : 2200;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [mood, breathe]);

  const well = size * 1.42;
  const box = size * 1.9;
  const ringScale = Animated.add(breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }), lvl.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16] }));
  const ringOpacity = Animated.add(breathe.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.22] }), lvl.interpolate({ inputRange: [0, 1], outputRange: [0, 0.2] }));
  const live = mood !== 'idle' && mood !== 'muted' && mood !== 'error';
  const tone = mood === 'error' ? 'danger' : mood === 'muted' ? 'glass' : 'indigo';
  const fg = mood === 'muted' ? colors.text : colors.onPrimary;

  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      {live && (
        <Animated.View pointerEvents="none"
          style={[styles.abs, { width: well, height: well, borderRadius: well / 2, backgroundColor: colors.primary, opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
      )}
      <View pointerEvents="none" style={[styles.abs, styles.well, { width: well, height: well, borderRadius: well / 2 }]}>
        <LinearGradient colors={['rgba(31,34,48,0.08)', 'rgba(31,34,48,0)']} style={{ height: well * 0.35 }} />
      </View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={20}
        style={({ pressed }) => pressed && { transform: [{ scale: 0.95 }] }}>
        <Gloss tone={tone} radius={size / 2}>
          <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
            {mood === 'muted' ? <MicOff size={size * 0.36} color={fg} strokeWidth={1.8} /> : <Mic size={size * 0.36} color={fg} strokeWidth={1.8} />}
          </View>
        </Gloss>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  well: { backgroundColor: '#EDEFF5', borderWidth: 1, borderColor: '#F7F8FC', overflow: 'hidden' },
});
