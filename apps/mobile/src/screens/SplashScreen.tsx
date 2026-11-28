import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Logo } from '../components/brand/Logo';
import { Wordmark } from '../components/brand/Wordmark';
import { ScreenBg } from '../components/ui';
import { playChime } from '../audio/chime';
import { colors } from '../theme';

/** Animated launch screen: the mascot pops in with a chime, the wordmark rises, then hands off. */
export function SplashScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  const intro = useRef(false);

  useEffect(() => {
    playChime();
    Animated.sequence([
      Animated.parallel([
        Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }),
        Animated.timing(ring, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.timing(rise, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(650),
    ]).start(() => { intro.current = true; if (readyRef.current) finish(); });
  }, []);

  // Wait for both the intro animation and app state (auth restore) before leaving.
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const finish = () => {
    Animated.timing(out, { toValue: 0, duration: 260, useNativeDriver: true }).start(onDone);
  };
  useEffect(() => { if (ready && intro.current) finish(); }, [ready]);

  return (
    <Animated.View style={{ flex: 1, opacity: out }}>
      <ScreenBg style={styles.center}>
        <View style={styles.center}>
          <Animated.View style={[styles.ring, {
            opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.5, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.9] }) }],
          }]} />
          <Animated.View style={{ transform: [{ scale: pop }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) }] }}>
            <Logo size={132} blink />
          </Animated.View>
          <Animated.View style={{ marginTop: 28, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
            <Wordmark size="lg" />
          </Animated.View>
        </View>
      </ScreenBg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 2, borderColor: colors.g2, top: '50%', marginTop: -130 },
});
