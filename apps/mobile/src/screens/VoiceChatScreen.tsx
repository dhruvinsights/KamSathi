import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { ChevronLeft, MessageSquareText, Mic, Send, Trash2, X } from 'lucide-react-native';
import { moodFor, Sathi } from '../components/Sathi';
import { VoiceMic, type MicMood } from '../components/VoiceMic';
import { Conversation } from '../components/Conversation';
import { EmergencyBanner } from '../components/EmergencyBanner';
import { ReceiptCard } from '../components/ReceiptCard';
import { IconButton, ScreenBg, Sunken } from '../components/ui';
import { strings } from '../i18n';
import { colors, space, type, font } from '../theme';
import type { useLiveSession } from '../hooks/useLiveSession';

export type Session = ReturnType<typeof useLiveSession>;

/** Older words fade back, the newest stay strong, like live captions. */
function Caption({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  const cut = words.length > 6 ? Math.floor(words.length * 0.4) : 0;
  const size = text.length > 180 ? 18 : text.length > 110 ? 20 : 23;
  return (
    <Text style={[styles.quote, { fontSize: size, lineHeight: size * 1.38 }]} accessibilityLiveRegion="polite">
      <Text style={{ color: colors.muted }}>“{words.slice(0, cut).join(' ')}{cut ? ' ' : ''}</Text>
      <Text>{words.slice(cut).join(' ')}”</Text>
    </Text>
  );
}

export function VoiceChatScreen({ session: s, onBack }: { session: Session; onBack: () => void }) {
  const t = strings(s.language);
  const { width } = useWindowDimensions();
  const [chat, setChat] = useState(false);
  const [draft, setDraft] = useState('');

  const status =
    s.error === 'mic' ? t.micDenied
      : s.phase === 'error' ? t.reconnect
        : s.phase === 'idle' ? t.tapToTalk
          : s.muted ? t.muted
            : { connecting: t.connecting, listening: t.listening, speaking: t.speaking, thinking: t.thinking }[s.phase];

  const micMood: MicMood = s.phase === 'error' ? 'error' : !s.active ? 'idle' : s.muted ? 'muted'
    : s.phase === 'speaking' ? 'speaking' : s.phase === 'listening' ? 'listening' : 'thinking';

  const onMic = () => (s.active ? s.setMuted(!s.muted) : s.start());
  const end = async () => { await s.stop(); onBack(); };
  const send = () => { if (!draft.trim()) return; s.sendText(draft); setDraft(''); };
  const hasChat = s.messages.length > 0 || s.receipts.length > 0 || s.timeline.length > 0;
  const confirmDelete = () =>
    Alert.alert(t.deleteChat, t.deleteChatConfirm, [
      { text: t.cancel, style: 'cancel' },
      { text: t.delete, style: 'destructive', onPress: () => { s.clearChat(); setDraft(''); setChat(false); } },
    ]);

  const lastAgent = [...s.messages].reverse().find((m) => m.role === 'agent' && m.text.trim());
  const lastUser = [...s.messages].reverse().find((m) => m.role === 'user' && m.text.trim());
  const receipt = s.receipts[0];
  // Sathi beams after a receipt, worries in an emergency, and otherwise follows the conversation.
  const sathiMood = moodFor(s.phase, { emergency: !!s.emergency, muted: s.muted });

  return (
    <ScreenBg>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <IconButton icon={ChevronLeft} label={t.back} onPress={onBack} size={46} />
          <Text style={styles.headerTitle}>{t.voiceChat}</Text>
          {hasChat ? <IconButton icon={Trash2} label={t.deleteChat} onPress={confirmDelete} size={46} /> : <View style={{ width: 46 }} />}
        </View>

        {s.emergency && (
          <EmergencyBanner steps={s.emergency.steps} call={s.emergency.call} title={t.emergency} callLabel={t.callNow} onDismiss={s.dismissEmergency} />
        )}

        {chat ? (
          <>
            <View style={styles.orbSmall}><Sathi size={70} compact mood={sathiMood} celebrate={s.receipts.length} /></View>
            <Conversation messages={s.messages} timeline={s.timeline} receipts={s.receipts} lang={s.language} placeholder={t.greeting} />
            <Sunken style={styles.typeBar}>
              <TextInput autoCorrect={false} spellCheck={false} value={draft} onChangeText={setDraft} placeholder={t.typeHere} placeholderTextColor={colors.placeholder}
                style={styles.typeInput} multiline maxLength={500} autoFocus returnKeyType="send" submitBehavior="submit" onSubmitEditing={send}
                accessibilityLabel={t.typeHere} />
              <IconButton icon={Send} label={t.send} onPress={send} size={42} tone="primary" disabled={!draft.trim()} />
            </Sunken>
          </>
        ) : (
          <ScrollView contentContainerStyle={styles.hero} showsVerticalScrollIndicator={false}>
            <Sathi size={Math.min(230, width * 0.56)} mood={sathiMood} celebrate={s.receipts.length} greet />
            {!!lastUser && <Text style={styles.you} numberOfLines={2}>{lastUser.text.trim()}</Text>}
            <Caption text={lastAgent?.text ?? t.greeting} />
            {!!receipt && <View style={styles.receipt}><ReceiptCard receipt={receipt} lang={s.language} compact /></View>}
          </ScrollView>
        )}

        <Text style={[styles.status, (s.phase === 'error' || s.error === 'mic') && { color: colors.danger }]} accessibilityLiveRegion="polite">
          {status}
        </Text>

        <View style={styles.controls}>
          <IconButton icon={chat ? Mic : MessageSquareText} label={chat ? t.voiceChat : t.typeMode} onPress={() => setChat((v) => !v)} size={56} />
          <VoiceMic mood={micMood} level={s.micLevel} size={84} onPress={onMic}
            label={s.active ? (s.muted ? t.unmute : t.mute) : t.tapToTalk} />
          <IconButton icon={X} label={t.endSession} onPress={end} size={56} />
        </View>
      </KeyboardAvoidingView>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(5), paddingTop: space(2) },
  headerTitle: { ...type.heading, fontSize: 18, color: colors.text, fontFamily: font.medium },
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(7), paddingVertical: space(4) },
  orbSmall: { alignItems: 'center', marginTop: space(1) },
  you: { ...type.label, color: colors.muted, textAlign: 'center', marginTop: space(5), fontFamily: font.regular },
  quote: { fontFamily: font.medium, color: colors.text, textAlign: 'center', marginTop: space(3) },
  receipt: { alignSelf: 'stretch', marginTop: space(5) },
  status: { ...type.label, color: colors.primary, textAlign: 'center', paddingHorizontal: space(6), marginVertical: space(2) },
  typeBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginHorizontal: space(4), marginBottom: space(1), padding: space(2), paddingLeft: space(4) },
  typeInput: { flex: 1, minHeight: 42, maxHeight: 120, ...type.body, color: colors.text, paddingTop: 10, paddingBottom: 10 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingBottom: space(3) },
});
