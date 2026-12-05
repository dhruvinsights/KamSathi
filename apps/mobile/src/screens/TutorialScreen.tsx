import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Speech from 'expo-speech';
import { AudioContext, type AudioBufferSourceNode } from 'react-native-audio-api';
import { Pointer, RotateCcw, Volume2, VolumeX } from 'lucide-react-native';
import { Sathi } from '../components/Sathi';
import { strings } from '../i18n';
import { SPEECH_LANG } from '../i18n-tour';
import { TOUR_AUDIO, TOUR_TEXT } from '../tour-audio';
import { Button, IconButton, ScreenBg } from '../components/ui';
import { colors, font, space, type } from '../theme';
import type { Lang, Worker } from '../types';

/** Real screens of the app, shown in a phone frame; each step zooms to the spot the worker should tap. */
const SHOTS = {
  home: require('../../assets/tour/home.jpg'),
  menu: require('../../assets/tour/menu.jpg'),
  voice: require('../../assets/tour/voice.jpg'),
  receipt: require('../../assets/tour/receipt.jpg'),
};

/** x, y: centre of the spot (0..1 of the screenshot); w, h: size of the highlight (0..1 of its width); z: zoom. */
type Step = { shot?: keyof typeof SHOTS; x?: number; y?: number; w?: number; h?: number; z?: number; tap?: boolean; round?: boolean };
const STEPS: Step[] = [
  {},                                                                                    // 1 Sathi says hello
  { shot: 'home', x: 0.5, y: 0.54, w: 0.3, h: 0.3, z: 1.9, tap: true, round: true },    // 2 the mic (or "Hi KamSathi")
  { shot: 'voice', x: 0.5, y: 0.565, w: 0.9, h: 0.16, z: 1.2 },                         // 3 speak; live caption
  { shot: 'receipt', x: 0.5, y: 0.63, w: 0.92, h: 0.48, z: 1.18 },                        // 4 read back, receipt number
  { shot: 'home', x: 0.098, y: 0.08, w: 0.15, h: 0.15, z: 2.3, tap: true, round: true }, // 5 your photo opens the menu
  { shot: 'menu', x: 0.39, y: 0.37, w: 0.74, h: 0.78, z: 1.25 },                         // 6 everything in the menu
  { shot: 'home', x: 0.5, y: 0.874, w: 0.94, h: 0.22, z: 1.7, tap: true },               // 7 type instead
  { shot: 'home', x: 0.845, y: 0.08, w: 0.24, h: 0.12, z: 2.2, tap: true },              // 8 SOS
  { shot: 'home', x: 0.444, y: 0.08, w: 0.4, h: 0.12, z: 2.0, tap: true },               // 9 Learn KamSathi again
];

const DEVANAGARI = ['mai', 'ne', 'sa', 'kok', 'doi', 'brx'];
/** Languages without their own recording use the closest one that has it. */
const tourLang = (lang: Lang) => (TOUR_TEXT[lang] ? lang : DEVANAGARI.includes(lang) ? 'hi' : lang === 'as' || lang === 'mni' ? 'bn' : lang === 'ks' || lang === 'sd' ? 'ur' : 'en');

/** The tour: a minute-long, step-by-step walk through the app, narrated in Sathi's voice in the worker's language. */
export function TutorialScreen({ lang, onDone }: { token?: string; worker: Worker; lang: Lang; onDone: () => void }) {
  const t = strings(lang);
  const L = tourLang(lang);
  const lines = TOUR_TEXT[L];
  const clips = TOUR_AUDIO[L];
  const [step, setStep] = useState(0);
  const [sound, setSound] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const last = step === lines.length - 1;
  const s = STEPS[step] ?? {};
  const { width, height } = useWindowDimensions();

  const fade = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  // ---- narration: the recorded clip, or the phone's own voice if a clip is missing ----
  const ctx = useRef<AudioContext | null>(null);
  const src = useRef<AudioBufferSourceNode | null>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Each play request gets a number; a clip that finishes loading after Back/Next was pressed is dropped,
  // so two steps never talk over each other.
  const playId = useRef(0);
  const stopVoice = () => {
    playId.current += 1;
    if (advance.current) clearTimeout(advance.current);
    advance.current = null;
    const node = src.current;
    src.current = null;
    try { node?.stop(); } catch {}
    Speech.stop();
    setSpeaking(false);
  };
  const next = () => setStep((n) => Math.min(n + 1, lines.length - 1));
  const play = async (auto: boolean) => {
    stopVoice();
    const id = playId.current;
    const done = () => { setSpeaking(false); if (auto && !last) advance.current = setTimeout(next, 900); };
    const clip = clips?.[step];
    if (clip != null) {
      try {
        ctx.current ??= new AudioContext();
        if (ctx.current.state !== 'running') await ctx.current.resume().catch(() => {});
        const buf = await ctx.current.decodeAudioData(clip);
        if (id !== playId.current) return; // the worker moved on while this clip was loading
        const node = ctx.current.createBufferSource();
        node.buffer = buf;
        node.connect(ctx.current.destination);
        node.onended = () => { if (src.current === node) { src.current = null; done(); } };
        src.current = node;
        setSpeaking(true);
        node.start();
        return;
      } catch { /* fall through to the phone's voice */ }
    }
    if (id !== playId.current) return;
    setSpeaking(true);
    Speech.speak(lines[step], { language: SPEECH_LANG[L] ?? 'en-IN', rate: 0.95, onDone: done, onStopped: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };

  // ---- each step: fade in, show the whole screen, then zoom to the spot and pulse ----
  useEffect(() => {
    fade.setValue(0); zoom.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.sequence([Animated.delay(550), Animated.timing(zoom, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: true })]).start();
    if (sound) play(true); else stopVoice();
    return () => { if (advance.current) clearTimeout(advance.current); };
  }, [step, sound]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => { loop.stop(); stopVoice(); ctx.current?.close().catch(() => {}); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => { stopVoice(); onDone(); };
  const toggleSound = () => { if (sound) stopVoice(); setSound((v) => !v); };

  // Phone frame: as large as the screen allows, leaving room for the caption and buttons.
  const H = Math.min(height * 0.5, 480);
  const W = H * (720 / 1600);
  const Z = s.z ?? 1;
  // Centre the spot while keeping the zoomed screenshot inside the frame.
  const clampT = (v: number, size: number) => Math.max(-(Z - 1) * size / 2, Math.min((Z - 1) * size / 2, v));
  const tx = clampT(-((s.x ?? 0.5) - 0.5) * W * Z, W);
  const ty = clampT(-((s.y ?? 0.5) - 0.5) * H * Z, H);
  const scale = zoom.interpolate({ inputRange: [0, 1], outputRange: [1, Z] });
  const shift = (v: number) => zoom.interpolate({ inputRange: [0, 1], outputRange: [0, v] });
  const hw = (s.w ?? 0.2) * W; const hh = (s.h ?? 0.1) * W;
  const hx = (s.x ?? 0.5) * W; const hy = (s.y ?? 0.5) * H;
  const spotBox = { left: hx - hw / 2, top: hy - hh / 2, width: hw, height: hh, borderRadius: s.round ? hw / 2 : 12 };
  const ring = { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] };
  const tapMotion = { transform: [{ translateY: pulse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 6, 0] }) }] };

  return (
    <ScreenBg>
      <View style={styles.top}>
        <View style={styles.dots} accessibilityLabel={`${step + 1} / ${lines.length}`}>
          {lines.map((_, i) => <View key={i} style={[styles.dot, i === step && styles.dotOn, i < step && styles.dotDone]} />)}
        </View>
        <Text style={styles.skip} onPress={finish} accessibilityRole="button" numberOfLines={1}>{t.skip}</Text>
      </View>

      <Animated.View style={[styles.center, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
        {s.shot ? (
          <View style={styles.stage}>
            <View style={[styles.phone, { width: W + 16, height: H + 16 }]}>
              <View style={{ width: W, height: H, borderRadius: 22, overflow: 'hidden', backgroundColor: '#fff' }}>
                <Animated.View style={{ width: W, height: H, transform: [{ translateX: shift(tx) }, { translateY: shift(ty) }, { scale }] }}>
                  <Image source={SHOTS[s.shot]} style={{ width: W, height: H }} resizeMode="cover" />
                  {/* highlight, pulse and a tapping finger on the spot */}
                  <Animated.View pointerEvents="none" style={[styles.spot, spotBox, { opacity: zoom }]} />
                  <Animated.View pointerEvents="none" style={[styles.spot, spotBox, ring]} />
                  {s.tap && (
                    <Animated.View pointerEvents="none" style={[styles.hand, tapMotion, { left: hx + hw * 0.15, top: hy + hh * 0.1, opacity: zoom }]}>
                      <Pointer size={W * 0.11} color="#1F2230" fill="#FFFFFF" strokeWidth={2.2} />
                    </Animated.View>
                  )}
                </Animated.View>
              </View>
            </View>
            <View style={styles.buddy}><Sathi size={78} compact mood={speaking ? 'speaking' : 'happy'} /></View>
          </View>
        ) : (
          <View style={[styles.stage, { height: H + 16 }]}>
            <Sathi size={Math.min(220, width * 0.55)} greet mood={speaking ? 'speaking' : last ? 'happy' : 'idle'} celebrate={last ? 1 : 0} />
          </View>
        )}
        <Text style={styles.caption} accessibilityLiveRegion="polite">{lines[step]}</Text>
      </Animated.View>

      <View style={styles.bottom}>
        <View style={styles.controls}>
          <IconButton icon={sound ? Volume2 : VolumeX} label={sound ? t.mute : t.unmute} onPress={toggleSound} size={48} />
          <IconButton icon={RotateCcw} label={t.listenAgain} onPress={() => play(false)} size={48} />
        </View>
        <Button label={last ? t.startUsing : t.next} onPress={() => (last ? finish() : next())} style={styles.cta} />
        {step > 0
          ? <Pressable onPress={() => setStep((n) => n - 1)} accessibilityRole="button" hitSlop={10}><Text style={styles.back} numberOfLines={1}>{t.back}</Text></Pressable>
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
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: space(6) },
  stage: { alignItems: 'center', justifyContent: 'center', marginBottom: space(5) },
  // Metallic look: dark glass body inside a light brushed rim, with a deep soft shadow.
  phone: { borderRadius: 32, padding: 7, backgroundColor: '#14161E', borderWidth: 2.5, borderColor: '#C7CCDA', shadowColor: '#1F2230', shadowOpacity: 0.38, shadowRadius: 26, shadowOffset: { width: 0, height: 18 }, elevation: 16 },
  spot: { position: 'absolute', borderWidth: 3, borderColor: colors.primary, backgroundColor: 'rgba(79,91,240,0.10)' },
  hand: { position: 'absolute' },
  buddy: { position: 'absolute', left: -6, bottom: -18 },
  caption: { fontFamily: font.medium, fontSize: 20, lineHeight: 29, color: colors.text, textAlign: 'center' },
  bottom: { alignItems: 'center', paddingBottom: space(5), gap: space(3) },
  controls: { flexDirection: 'row', gap: space(4) },
  cta: { alignSelf: 'stretch', marginHorizontal: space(5) },
  back: { ...type.label, color: colors.textSoft, paddingVertical: 2 },
});
