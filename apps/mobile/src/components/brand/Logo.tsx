import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { colors } from '../../theme';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

type Props = { size?: number; blink?: boolean };

/**
 * KamSathi mascot mark: a friendly speech-bubble "sathi" wearing a safety helmet.
 * Original artwork drawn in code (viewBox 120×120) so it stays crisp at every size.
 */
export function Logo({ size = 96, blink = false }: Props) {
  const eye = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!blink) return;
    const once = Animated.sequence([
      Animated.timing(eye, { toValue: 0.12, duration: 90, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.timing(eye, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]);
    const loop = Animated.loop(Animated.sequence([Animated.delay(700), once, Animated.delay(2200), once, Animated.delay(120), once]));
    loop.start();
    return () => loop.stop();
  }, [blink, eye]);

  const ry = eye.interpolate({ inputRange: [0, 1], outputRange: [0, 8.5] });
  const pupilRy = eye.interpolate({ inputRange: [0, 1], outputRange: [0, 3.6] });

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityRole="image" accessibilityLabel="KamSathi logo">
      <Defs>
        <LinearGradient id="ks-body" x1="14" y1="30" x2="106" y2="112" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={colors.g1} />
          <Stop offset="0.55" stopColor={colors.g2} />
          <Stop offset="1" stopColor={colors.g3} />
        </LinearGradient>
        <LinearGradient id="ks-hat" x1="30" y1="12" x2="90" y2="44" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FFD54F" />
          <Stop offset="1" stopColor={colors.gYellow} />
        </LinearGradient>
      </Defs>

      {/* body + tail */}
      <Rect x="12" y="32" width="96" height="74" rx="28" fill="url(#ks-body)" />
      <Path d="M30 96 L20 115 L50 102 Z" fill="url(#ks-body)" strokeLinejoin="round" />

      {/* safety helmet */}
      <Path d="M31 42 C31 15 89 15 89 42 Z" fill="url(#ks-hat)" />
      <Rect x="56" y="15" width="8" height="26" rx="4" fill="#FFE082" opacity={0.9} />
      <Rect x="22" y="38" width="76" height="9" rx="4.5" fill="#F29900" />

      {/* face */}
      <AnimatedEllipse cx="45" cy="68" rx="6.5" ry={ry} fill="#FFFFFF" />
      <AnimatedEllipse cx="75" cy="68" rx="6.5" ry={ry} fill="#FFFFFF" />
      <AnimatedEllipse cx="46" cy="69.5" rx="3.4" ry={pupilRy} fill="#1F1F1F" />
      <AnimatedEllipse cx="76" cy="69.5" rx="3.4" ry={pupilRy} fill="#1F1F1F" />
      <Circle cx="47.4" cy="66.8" r="1.2" fill="#FFFFFF" />
      <Circle cx="77.4" cy="66.8" r="1.2" fill="#FFFFFF" />
      <Ellipse cx="34" cy="82" rx="6" ry="3.6" fill="#FFC1CC" opacity={0.75} />
      <Ellipse cx="86" cy="82" rx="6" ry="3.6" fill="#FFC1CC" opacity={0.75} />
      <Path d="M51 83 Q60 92 69 83" stroke="#FFFFFF" strokeWidth={4.2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
