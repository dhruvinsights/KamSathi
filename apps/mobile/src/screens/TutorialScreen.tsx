import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Speech from 'expo-speech';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react-native';
import { art } from '../assets';
import { Orb } from '../components/Orb';
import { strings } from '../i18n';
import { SPEECH_LANG, TOUR } from '../i18n-tour';
import { Button, IconButton, ScreenBg } from '../components/ui';
import { colors, space, type, font } from '../theme';
import type { Lang, Worker } from '../types';

const ART = [art.mascotWave, null, art.mascotMic, art.mascotSuccess, art.mascotLanguages];

/**
 * First-run tour: five short steps read aloud by the phone's own voice. It needs no AI and no
 * network, starts instantly, and works as read-along text if the phone has no voice for the language.
 */
export function TutorialScreen({ worker, lang, onDone }: { token?: string; worker: Worker; lang: Lang; onDone: () => void }) {
  const t = strings(lang);
  const script = TOUR[lang] ?? TOUR.en;
  const speechLang = TOUR[lang] ? SPEECH_LANG[lang] ?? 'en-IN' : 'en-IN';
  const first = worker.name.split(' ')[0];
  const [step, setStep] = useState(0);
  const [sound, setSound] = useState(true);
  const [hasVoice, setHasVoice] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;
  const last = step === script.length - 1;
  const text = script[step].replace('{name}', first);

  // Is there a voice for this language on this phone? If not, the tour is read-along text.
  useEffect(() => {
    Speech.getAvailableVoicesAsync().then((voices) => {
      const base = speechLang.split('-')[0];
      setHasVoice(voices.length === 0 || voices.some((v) => v.language?.toLowerCase().replace('_', '-').startsWith(base)));
    }).catch(() => {});
  }, [speechLang]);

  const say = (onDone?: () => void) => {
    Speech.stop();
    setSpeaking(true);
    Speech.speak(text, {
      language: speechLang, rate: 0.95,
      onDone: () => { setSpeaking(false); onDone?.(); },
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  // Each step fades in and is read aloud; when the voice finishes, the tour moves on by itself.
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Speech.stop();
    if (!sound || !hasVoice) { setSpeaking(false); return; }
    let advance: ReturnType<typeof setTimeout> | undefined;
    say(() => { if (!last) advance = setTimeout(() => setStep((s) => Math.min(s + 1, script.length - 1)), 700); });
    return () => { if (advance) clearTimeout(advance); };
  }, [step, sound, hasVoice]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { Speech.stop(); }, []);

  const finish = () => { Speech.stop(); onDone(); };
  const toggleSound = () => { if (sound) Speech.stop(); setSound((v) => !v); };

  return (
    <ScreenBg>
      <View style={styles.top}>
        <View style={styles.dots} accessibilityLabel={`${step + 1} / ${script.length}`}>
          {script.map((_, i) => <View key={i} style={[styles.dot, i === step && styles.dotOn, i < step && styles.dotDone]} />)}
        </View>
        <Text style={styles.skip} onPress={finish} accessibilityRole="button" numberOfLines={1}>{t.skip}</Text>
      </View>

      <Animated.View style={[styles.center, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
        <View style={styles.artBox}>
          {ART[step] ? <Image source={ART[step]!} style={styles.art} accessibilityElementsHidden />
            : <Orb size={150} mood={speaking ? 'speaking' : 'idle'} />}
        </View>
        <Text style={styles.caption} accessibilityLiveRegion="polite">{text}</Text>
        {!hasVoice && <Text style={styles.note}>{t.noVoice}</Text>}
      </Animated.View>

      <View style={styles.bottom}>
        <View style={styles.controls}>
          <IconButton icon={sound ? Volume2 : VolumeX} label={sound ? t.mute : t.unmute} onPress={toggleSound} size={48} />
          <IconButton icon={RotateCcw} label={t.listenAgain} onPress={() => say()} size={48} disabled={!hasVoice} />
        </View>
        <Button label={last ? t.startUsing : t.next} onPress={() => (last ? finish() : setStep((s) => s + 1))} style={styles.cta} />
        {step > 0
          ? <Pressable onPress={() => setStep((s) => s - 1)} accessibilityRole="button" hitSlop={10}><Text style={styles.back} numberOfLines={1}>{t.back}</Text></Pressable>
          : <View style={{ height: 22 }} />}
      </View>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space(5), paddingTop: space(3) },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { width: 24, backgroundColor: colors.primary },
  dotDone: { backgroundColor: colors.primarySoft },
  skip: { ...type.bodyStrong, color: colors.textSoft, padding: space(2) },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: space(7) },
  artBox: { height: 200, alignItems: 'center', justifyContent: 'center', marginBottom: space(6) },
  art: { width: 190, height: 190 },
  caption: { fontFamily: font.medium, fontSize: 24, lineHeight: 34, color: colors.text, textAlign: 'center' },
  note: { ...type.label, color: colors.muted, textAlign: 'center', marginTop: space(4), alignSelf: 'stretch' },
  bottom: { alignItems: 'center', paddingBottom: space(5), gap: space(3) },
  controls: { flexDirection: 'row', gap: space(4) },
  cta: { alignSelf: 'stretch', marginHorizontal: space(5) },
  back: { ...type.label, color: colors.textSoft, paddingVertical: 2 },
});
