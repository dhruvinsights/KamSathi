import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import type { Phase } from '../hooks/useLiveSession';

type Props = { phase: Phase; level: number; muted: boolean; onPress: () => void; label: string };

const SIZE = 168;

export function MicOrb({ phase, level, muted, onPress, label }: Props) {
  const pulse = useRef(new Animated.Value(0)).current;
  const lvl = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: phase === 'speaking' ? 900 : 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    if (phase !== 'idle' && phase !== 'error') loop.start();
    else pulse.setValue(0);
    return () => loop.stop();
  }, [phase, pulse]);

  useEffect(() => {
    Animated.spring(lvl, { toValue: muted ? 0 : level, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  }, [level, muted, lvl]);

  const tint =
    phase === 'speaking' ? colors.agent
      : phase === 'error' ? colors.danger
        : phase === 'idle' ? colors.accent
          : muted ? colors.muted : colors.accent;

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });
  const coreScale = lvl.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.ring, { borderColor: tint, opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.96 : 1 }] }]}
        hitSlop={24}
      >
        <Animated.View style={[styles.core, { backgroundColor: tint, transform: [{ scale: coreScale }] }]}>
          <MicGlyph color={phase === 'speaking' ? '#04121F' : colors.accentInk} phase={phase} />
        </Animated.View>
      </Pressable>
      <Text style={styles.label} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function MicGlyph({ color, phase }: { color: string; phase: Phase }) {
  if (phase === 'speaking') {
    return (
      <View style={styles.bars}>
        {[18, 34, 48, 34, 18].map((h, i) => <View key={i} style={[styles.bar, { height: h, backgroundColor: color }]} />)}
      </View>
    );
  }
  if (phase === 'thinking' || phase === 'connecting') {
    return (
      <View style={styles.bars}>
        {[0, 1, 2].map((i) => <View key={i} style={[styles.dot, { backgroundColor: color }]} />)}
      </View>
    );
  }
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[styles.capsule, { backgroundColor: color }]} />
      <View style={[styles.arc, { borderColor: color }]} />
      <View style={[styles.stem, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 28 },
  ring: { position: 'absolute', top: 28, width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 6 },
  core: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  label: { color: colors.text, marginTop: 22, fontSize: 17, fontWeight: '600', textAlign: 'center', paddingHorizontal: 24 },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  bar: { width: 9, borderRadius: 5 },
  dot: { width: 14, height: 14, borderRadius: 7, marginHorizontal: 3 },
  capsule: { width: 34, height: 54, borderRadius: 17 },
  arc: { width: 56, height: 30, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, borderWidth: 5, borderTopWidth: 0, marginTop: -18 },
  stem: { width: 5, height: 14 },
});
