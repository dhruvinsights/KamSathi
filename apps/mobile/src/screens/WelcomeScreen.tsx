import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Orb } from '../components/Orb';
import { Logo } from '../components/brand/Logo';
import { Wordmark } from '../components/brand/Wordmark';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { Button, ScreenBg } from '../components/ui';
import { colors, space, type } from '../theme';

/** Mockup screen 1: big orb, name, one-line promise, primary CTA. */
export function WelcomeScreen({ onSignUp, onSignIn }: { onSignUp: () => void; onSignIn: () => void }) {
  const { width } = useWindowDimensions();
  const orb = width * 1.05;
  return (
    <ScreenBg underStatusBar>
      <VideoBackdrop />
      <View style={[styles.orb, { width: orb * 1.35, height: orb * 1.35, left: -orb * 0.42, top: -orb * 0.5 }]}>
        <Orb size={orb} mood="idle" />
      </View>
      <View style={styles.content}>
        <View style={styles.logo}><Logo size={64} blink /></View>
        <Wordmark size="lg" />
        <Text style={styles.tag}>Your voice has the power to get work done.{'\n'}Speak, and KamSathi takes care of the rest.</Text>
        <Text style={styles.tagHi}>आपकी आवाज़, आपका काम</Text>
        <Button label="Get started" onPress={onSignUp} style={styles.cta} />
        <Button label="I already have an account" variant="ghost" onPress={onSignIn} />
      </View>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute' },
  content: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: space(6), paddingBottom: space(4) },
  logo: { marginBottom: space(3) },
  tag: { ...type.body, color: colors.textSoft, textAlign: 'center', marginTop: space(4) },
  tagHi: { ...type.label, color: colors.primary, marginTop: space(2) },
  cta: { alignSelf: 'stretch', marginTop: space(8) },
});
