import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { SPEECH_LANG } from '../i18n-tour';

/**
 * "Hi KamSathi" / "Suno KamSathi": hands-free start while the app is open on the Home screen.
 * Uses the phone's own speech recognizer (on-device where available), so nothing leaves the phone
 * until the wake phrase is heard. Listening stops whenever the app is in the background or a
 * conversation is running, and the microphone is released before KamSathi starts talking.
 */
// The name as recognizers actually write it: KamSathi, Kaam Saathi, Kam Sati, "come/calm Sathi", काम साथी …
const WAKE = /(?:k[aā]a?m|come|calm|cam)\s*-?\s*s[aā]a?t?h?[iy]\b|(?:काम|कम|काम्)\s*-?\s*(?:साथी|साथि|सथी|साती)/i;

export const heardWakeWord = (text: string) => WAKE.test(text.normalize('NFC'));

let micHeld = false;
/** Called before a voice session opens the mic: stops wake listening and gives the mic a moment to free up. */
export async function releaseWakeMic() {
  if (!micHeld) return;
  micHeld = false;
  try { ExpoSpeechRecognitionModule.abort(); } catch {}
  await new Promise((r) => setTimeout(r, 300));
}

export function useWakeWord({ enabled, lang, onWake }: { enabled: boolean; lang: string; onWake: () => void }) {
  const [listening, setListening] = useState(false);
  const [available, setAvailable] = useState(true);
  const active = useRef(false);
  const fired = useRef(false);
  const restart = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDeviceOk = useRef(true); // falls back to the phone's online recognizer if the language has no offline model
  // Only a real move to the background counts. Android reports a brief 'inactive' while the recognizer
  // starts (and during permission checks), which would otherwise stop and restart listening in a loop.
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const permitted = useRef<boolean | null>(null);
  const onWakeRef = useRef(onWake);
  onWakeRef.current = onWake;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s !== 'background'));
    return () => sub.remove();
  }, []);

  const want = enabled && foreground && available;

  const begin = async () => {
    if (active.current) return;
    try {
      if (permitted.current === null) {
        const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        permitted.current = perm.granted;
        if (__DEV__) console.log('[wake] permission', perm.granted);
      }
      if (!permitted.current) { setAvailable(false); return; }
      if (__DEV__) console.log('[wake] available', ExpoSpeechRecognitionModule.isRecognitionAvailable(), 'onDevice', ExpoSpeechRecognitionModule.supportsOnDeviceRecognition());
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) { setAvailable(false); return; }
      const onDevice = onDeviceOk.current && ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
      active.current = true;
      micHeld = true;
      fired.current = false;
      ExpoSpeechRecognitionModule.start({
        // Hinglish speakers say the name the Hindi way; English and Indian languages use their own locale.
        lang: lang === 'hinglish' ? 'hi-IN' : SPEECH_LANG[lang] ?? 'en-IN',
        interimResults: true,
        continuous: true, // also keeps Android 13+ from beeping on every restart
        requiresOnDeviceRecognition: onDevice,
        addsPunctuation: false,
        contextualStrings: ['KamSathi', 'Kam Sathi', 'Hi KamSathi', 'Suno KamSathi', 'कामसाथी', 'काम साथी'],
        iosTaskHint: 'confirmation',
      });
    } catch (err) {
      if (__DEV__) console.log('[wake] start failed', String(err));
      active.current = false;
      setAvailable(false);
    }
  };

  const halt = () => {
    if (restart.current) clearTimeout(restart.current);
    restart.current = null;
    if (!active.current) return;
    active.current = false;
    micHeld = false;
    try { ExpoSpeechRecognitionModule.abort(); } catch {}
    setListening(false);
  };

  useEffect(() => {
    if (__DEV__) console.log('[wake] want', want, { enabled, foreground, available, lang });
    if (want) begin(); else halt();
    return halt;
  }, [want, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('result', (e) => {
    if (fired.current || !active.current) return;
    const text = e.results.map((r) => r.transcript).join(' ');
    if (__DEV__) console.log('[wake] heard', text);
    if (!heardWakeWord(text)) return;
    fired.current = true;
    halt();
    // Give the recognizer a moment to release the microphone before the voice session takes it.
    setTimeout(() => onWakeRef.current(), 350);
  });
  // Recognizers stop on their own (silence, time limits, no match): start again while still wanted.
  const again = () => {
    const was = active.current;
    active.current = false;
    setListening(false);
    if (was && !fired.current) restart.current = setTimeout(() => { if (wantRef.current) begin(); }, 600);
  };
  const wantRef = useRef(want);
  wantRef.current = want;
  useSpeechRecognitionEvent('end', again);
  useSpeechRecognitionEvent('error', (e) => {
    if (__DEV__) console.log('[wake] error', e.error, e.message);
    if (e.error === 'language-not-supported' && onDeviceOk.current) onDeviceOk.current = false;
    else if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'language-not-supported') setAvailable(false);
    again();
  });

  return { listening: listening && want };
}
