import { useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useEventListener } from 'expo';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { media } from '../assets';
import { colors } from '../theme';

const SPEED = 0.55; // slower, calmer motion
const FADE_OUT_MS = 700;
const FADE_IN_MS = 1100;

/**
 * Muted, slow brand animation for the signed-out screens (language, welcome, sign-in, sign-up);
 * inside the app the canvas stays flat. Instead of jumping back to the first frame, each loop
 * fades out, restarts and fades back in, so the loop point is never visible.
 */
export function VideoBackdrop({ fade = 0.5, height = '100%', opacity = 0.4 }: { fade?: number; height?: `${number}%` | number; opacity?: number }) {
  const shown = useRef(new Animated.Value(0)).current;
  const player = useVideoPlayer(media.voiceBackground, (p) => {
    p.loop = false;
    p.muted = true;
    p.playbackRate = SPEED;
    p.play();
    Animated.timing(shown, { toValue: 1, duration: FADE_IN_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  });

  useEventListener(player, 'playToEnd', () => {
    Animated.timing(shown, { toValue: 0, duration: FADE_OUT_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      player.currentTime = 0;
      player.playbackRate = SPEED;
      player.play();
      Animated.timing(shown, { toValue: 1, duration: FADE_IN_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });
  });

  return (
    <View style={[StyleSheet.absoluteFill, { height }]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(shown, opacity) }]}>
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false}
          allowsPictureInPicture={false} accessible={false} />
      </Animated.View>
      <LinearGradient colors={['rgba(246,244,241,0)', `rgba(246,244,241,${fade})`, colors.bg]} locations={[0, 0.6, 1]}
        style={StyleSheet.absoluteFill} />
    </View>
  );
}
