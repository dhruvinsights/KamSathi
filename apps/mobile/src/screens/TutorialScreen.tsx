import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { art } from '../assets';
import { Sparkles } from 'lucide-react-native';
import { strings } from '../i18n';
import { useLiveSession } from '../hooks/useLiveSession';
import { Button, ScreenBg } from '../components/ui';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { VoiceMic, type MicMood } from '../components/VoiceMic';
import { colors, space, type } from '../theme';
import type { Lang, Worker } from '../types';

/**
 * First-run voice tour: KamSathi explains the app out loud in the chosen language and lets the user
 * practise once. The tour agent has no tools, so nothing said here creates a real ticket.
 */
export function TutorialScreen({ token, worker, lang, onDone }: { token: string; worker: Worker; lang: Lang; onDone: () => void }) {
  const tour = useLiveSession(token, lang, { mode: 'tutorial' });
  const t = strings(lang);
  const lastAgent = [...tour.messages].reverse().find((m) => m.role === 'agent');
  const lastUser = [...tour.messages].reverse().find((m) => m.role === 'user');
  const mood: MicMood = tour.phase === 'error' ? 'error' : !tour.active ? 'idle' : tour.muted ? 'muted'
    : tour.phase === 'speaking' ? 'speaking' : tour.phase === 'listening' ? 'listening' : 'thinking';

  useEffect(() => () => { tour.stop(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async () => { await tour.stop(); onDone(); };

  return (
    <ScreenBg>
      <VideoBackdrop fade={0.5} />
      <View style={styles.top}>
        <View style={styles.badge}><Sparkles size={14} color={colors.primary} /><Text style={styles.badgeText}>{t.poweredBy}</Text></View>
        <Text style={styles.skip} onPress={finish} accessibilityRole="button">{t.skip}</Text>
      </View>

      <View style={styles.center}>
        {!tour.active && tour.messages.length === 0 ? (
          <>
            <Image source={art.mascotWave} style={styles.art} accessibilityElementsHidden />
            <Text style={styles.title}>{t.tourTitle}</Text>
            <Text style={styles.sub}>{t.tourSub}</Text>
          </>
        ) : (
          <>
            <Image source={art.mascotMic} style={[styles.art, { width: 130, height: 130 }]} accessibilityElementsHidden />
            <Text style={styles.quote} accessibilityLiveRegion="polite">{lastAgent?.text?.trim() || '…'}</Text>
            {!!lastUser && <Text style={styles.you}>“{lastUser.text.trim()}”</Text>}
          </>
        )}
      </View>

      <View style={styles.bottom}>
        <VoiceMic mood={mood} level={tour.micLevel} size={96} label={t.tapAndSpeak}
          onPress={() => (tour.active ? tour.setMuted(!tour.muted) : tour.start())} />
        <Text style={styles.status}>
          {!tour.active ? t.tapAndSpeak : tour.phase === 'speaking' ? t.speaking : tour.phase === 'listening' ? t.listening : t.thinking}
        </Text>
        {tour.active || tour.messages.length > 0
          ? <Button label={t.done} variant="secondary" onPress={finish} style={styles.cta} />
          : <Button label={t.tourStart} onPress={() => tour.start()} style={styles.cta} />}
      </View>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space(5), paddingTop: space(3) },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  badgeText: { ...type.caption, color: colors.primary, fontWeight: '600' },
  skip: { ...type.bodyStrong, color: colors.textSoft, padding: space(2) },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: space(7) },
  art: { width: 180, height: 180, alignSelf: 'center', marginBottom: space(4) },
  title: { ...type.display, color: colors.text, textAlign: 'center' },
  sub: { ...type.body, color: colors.textSoft, textAlign: 'center', marginTop: space(3) },
  quote: { ...type.title, fontSize: 24, lineHeight: 34, color: colors.text, textAlign: 'center' },
  you: { ...type.body, color: colors.muted, textAlign: 'center', marginTop: space(4), fontStyle: 'italic' },
  bottom: { alignItems: 'center', paddingBottom: space(6) },
  status: { ...type.label, color: colors.primary, marginTop: -space(2), marginBottom: space(4) },
  cta: { alignSelf: 'stretch', marginHorizontal: space(5) },
});
