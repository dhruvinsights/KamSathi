import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { art } from '../../assets';

type Props = { size?: number; blink?: boolean; variant?: keyof typeof art };

/** KamSathi mascot (3D artwork). `blink` adds a gentle bob so the character feels alive. */
export function Logo({ size = 96, blink = false, variant = 'mascot' }: Props) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!blink) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [blink, bob]);
  return (
    <Animated.Image source={art[variant]} accessibilityRole="image" accessibilityLabel="KamSathi"
      style={{ width: size, height: size, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.05] }) }] }} />
  );
}
