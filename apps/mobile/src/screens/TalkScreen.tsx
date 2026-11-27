import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MicOrb } from '../components/MicOrb';
import { Conversation } from '../components/Conversation';
import { EmergencyBanner } from '../components/EmergencyBanner';
import { languageLabel, strings } from '../i18n';
import { colors, radius } from '../theme';
import type { useLiveSession } from '../hooks/useLiveSession';
import type { Lang, Worker } from '../types';

type Session = ReturnType<typeof useLiveSession>;
type Props = { worker: Worker; machine?: string; session: Session };

const LANGS: Lang[] = ['hi', 'hinglish', 'en'];

export function TalkScreen({ worker, machine, session: s }: Props) {
  const t = strings(s.language);
  const label =
    s.error === 'mic' ? t.micDenied
      : s.phase === 'error' ? t.reconnect
        : s.phase === 'idle' ? t.tapToTalk
          : s.muted ? t.muted
            : { connecting: t.connecting, listening: t.listening, speaking: t.speaking, thinking: t.thinking }[s.phase];

  const [draft, setDraft] = useState('');
  const send = () => {
    if (!draft.trim()) return;
    s.sendText(draft);
    setDraft('');
  };

  const onOrb = () => {
    if (!s.active) s.start();
    else s.setMuted(!s.muted);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>{worker.name.split(' ')[0]}</Text>
          {!!machine && <Text style={styles.machine}>{machine}</Text>}
        </View>
        <View style={styles.langs}>
          {LANGS.map((l) => (
            <Pressable key={l} onPress={() => s.setLanguage(l)} disabled={s.active}
              style={[styles.lang, s.language === l && styles.langOn]} accessibilityRole="button" accessibilityState={{ selected: s.language === l }}>
              <Text style={[styles.langText, s.language === l && { color: colors.accentInk }]}>{languageLabel[l]}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {s.emergency && (
        <EmergencyBanner steps={s.emergency.steps} call={s.emergency.call} title={t.emergency} callLabel={t.callNow} onDismiss={s.dismissEmergency} />
      )}

      <Conversation messages={s.messages} timeline={s.timeline} receipts={s.receipts} lang={s.language} placeholder={t.hint} />

      <View style={styles.typeBar}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t.typeHere}
          placeholderTextColor={colors.muted}
          style={styles.typeInput}
          returnKeyType="send"
          onSubmitEditing={send}
          submitBehavior="submit"
          multiline
          maxLength={500}
          accessibilityLabel={t.typeHere}
        />
        <Pressable onPress={send} disabled={!draft.trim()} style={[styles.sendBtn, !draft.trim() && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel={t.send}>
          <Text style={styles.sendText}>{t.send}</Text>
        </Pressable>
      </View>

      <View style={styles.dock}>
        <MicOrb phase={s.phase} level={s.micLevel} muted={s.muted} onPress={onOrb} label={label} />
        {s.active && (
          <View style={styles.controls}>
            <Pressable style={styles.ctrl} onPress={() => s.setMuted(!s.muted)}>
              <Text style={styles.ctrlText}>{s.muted ? t.unmute : t.mute}</Text>
            </Pressable>
            <Pressable style={[styles.ctrl, { borderColor: colors.danger }]} onPress={s.stop}>
              <Text style={[styles.ctrlText, { color: colors.danger }]}>{t.endSession}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 6, gap: 12 },
  hello: { color: colors.text, fontSize: 24, fontWeight: '800' },
  machine: { color: colors.muted, fontSize: 14, marginTop: 2 },
  langs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 3 },
  lang: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.pill },
  langOn: { backgroundColor: colors.accent },
  langText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  typeBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  typeInput: { flex: 1, minHeight: 46, maxHeight: 110, backgroundColor: colors.surface, color: colors.text, borderRadius: radius.md, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, fontSize: 16 },
  sendBtn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingHorizontal: 18, height: 46, justifyContent: 'center' },
  sendText: { color: colors.accentInk, fontWeight: '800', fontSize: 15 },
  dock: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg, paddingBottom: 8 },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: 12, paddingBottom: 8 },
  ctrl: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 22, paddingVertical: 10 },
  ctrlText: { color: colors.text, fontWeight: '700', fontSize: 15 },
});
