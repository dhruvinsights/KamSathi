import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { media } from '../assets';
import { colors } from '../theme';

/** Muted, looping brand animation behind the voice screens, fading into the canvas. */
export function VideoBackdrop({ fade = 0.55, height = '100%' }: { fade?: number; height?: `${number}%` | number }) {
  const player = useVideoPlayer(media.voiceBackground, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <View style={[StyleSheet.absoluteFill, { height }]} pointerEvents="none">
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false}
        allowsPictureInPicture={false} accessible={false} />
      <LinearGradient colors={['rgba(249,251,252,0)', `rgba(249,251,252,${fade})`, colors.bg]} locations={[0, 0.6, 1]}
        style={StyleSheet.absoluteFill} />
    </View>
  );
}
