import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Keyboard, Mic, MicOff, Send, Trash2, X } from 'lucide-react-native';
import { Orb, type OrbMood } from '../components/Orb';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { VoiceMic, type MicMood } from '../components/VoiceMic';
import { Conversation } from '../components/Conversation';
import { EmergencyBanner } from '../components/EmergencyBanner';
import { IconButton, ScreenBg } from '../components/ui';
import { strings } from '../i18n';
import { colors, gradients, radius, shadows, space, type } from '../theme';
import type { useLiveSession } from '../hooks/useLiveSession';

export type Session = ReturnType<typeof useLiveSession>;

export function VoiceChatScreen({ session: s, onBack }: { session: Session; onBack: () => void }) {
  const t = strings(s.language);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');

  const status =
    s.error === 'mic' ? t.micDenied
      : s.phase === 'error' ? t.reconnect
        : s.phase === 'idle' ? t.tapToTalk
          : s.muted ? t.muted
            : { connecting: t.connecting, listening: t.listening, speaking: t.speaking, thinking: t.thinking }[s.phase];

  const mood: OrbMood = s.phase === 'error' ? 'error' : s.muted && s.active ? 'muted'
    : s.phase === 'connecting' || s.phase === 'thinking' ? 'thinking' : s.phase === 'idle' ? 'idle' : s.phase;


  const micMood: MicMood = s.phase === 'error' ? 'error' : !s.active ? 'idle' : s.muted ? 'muted'
    : s.phase === 'speaking' ? 'speaking' : s.phase === 'listening' ? 'listening' : 'thinking';

  const onMic = () => (s.active ? s.setMuted(!s.muted) : s.start());
  const end = async () => { await s.stop(); onBack(); };
  const send = () => {
    if (!draft.trim()) return;
    s.sendText(draft);
    setDraft('');
  };
  const hasChat = s.messages.length > 0 || s.receipts.length > 0 || s.timeline.length > 0;
  const confirmDelete = () =>
    Alert.alert(t.deleteChat, t.deleteChatConfirm, [
      { text: t.cancel, style: 'cancel' },
      { text: t.delete, style: 'destructive', onPress: () => { s.clearChat(); setDraft(''); } },
    ]);

  return (
    <ScreenBg>
      <VideoBackdrop fade={0.7} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <IconButton icon={ChevronLeft} label={t.back} onPress={onBack} size={44} />
          <Text style={styles.headerTitle}>{t.voiceChat}</Text>
          {hasChat ? <IconButton icon={Trash2} label={t.deleteChat} onPress={confirmDelete} size={44} tone="danger" /> : <View style={{ width: 44 }} />}
        </View>

        {s.emergency && (
          <EmergencyBanner steps={s.emergency.steps} call={s.emergency.call} title={t.emergency} callLabel={t.callNow} onDismiss={s.dismissEmergency} />
        )}

        {hasChat ? (
          <>
            <View style={styles.orbSmall}><Orb size={110} mood={mood} level={s.micLevel} /></View>
            <Conversation messages={s.messages} timeline={s.timeline} receipts={s.receipts} lang={s.language} placeholder={t.greeting} />
          </>
        ) : (
          <View style={styles.hero}>
            <Orb size={230} mood={mood} level={s.micLevel} />
            <Text style={styles.quote}>“{t.greeting}”</Text>
          </View>
        )}

        <Text style={[styles.status, (s.phase === 'error' || s.error === 'mic') && { color: colors.danger }]} accessibilityLiveRegion="polite">
          {status}
        </Text>

        {typing && (
          <View style={styles.typeBar}>
            <TextInput autoCorrect={false} spellCheck={false} value={draft} onChangeText={setDraft} placeholder={t.typeHere} placeholderTextColor={colors.placeholder}
              style={styles.typeInput} multiline maxLength={500} autoFocus returnKeyType="send" submitBehavior="submit" onSubmitEditing={send}
              accessibilityLabel={t.typeHere} />
            <IconButton icon={Send} label={t.send} onPress={send} size={44} tone="primary" disabled={!draft.trim()} />
          </View>
        )}

        <View style={styles.controls}>
          <IconButton icon={Keyboard} label={t.typeMode} onPress={() => setTyping((v) => !v)} size={56} />
          <VoiceMic mood={micMood} level={s.micLevel} size={88} onPress={onMic}
            label={s.active ? (s.muted ? t.unmute : t.mute) : t.tapToTalk} />
          <IconButton icon={X} label={t.endSession} onPress={end} size={56} />
        </View>
      </KeyboardAvoidingView>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(5), paddingTop: space(2) },
  headerTitle: { ...type.heading, color: colors.text, fontWeight: '500' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(8) },
  orbSmall: { alignItems: 'center', marginTop: -space(2), marginBottom: -space(4) },
  quote: { ...type.heading, fontSize: 21, lineHeight: 30, color: colors.text, textAlign: 'center', marginTop: space(6) },
  status: { ...type.label, color: colors.primary, textAlign: 'center', paddingHorizontal: space(6), marginVertical: space(3) },
  typeBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: space(5), paddingBottom: space(3) },
  typeInput: {
    flex: 1, minHeight: 48, maxHeight: 120, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 13, ...type.body, color: colors.text,
  },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingBottom: space(4), paddingTop: space(2) },
  micWrap: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 104, height: 104, borderRadius: 52, backgroundColor: colors.g1 },
  micRing: { width: 112, height: 112, borderRadius: 56, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },
  mic: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
});
