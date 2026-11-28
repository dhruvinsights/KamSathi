import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Globe, Mic, Send, Sparkles } from 'lucide-react-native';
import { languageLabel, strings } from '../i18n';
import { Avatar, IconButton, ScreenBg } from '../components/ui';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { VoiceMic } from '../components/VoiceMic';
import { colors, radius, shadows, space, statusColor, type } from '../theme';
import type { Session } from './VoiceChatScreen';
import type { Ticket, Worker } from '../types';

type Props = {
  worker: Worker;
  machine?: string;
  shift?: string;
  recent: Ticket[];
  session: Session;
  onVoice: () => void;
  onRequests: () => void;
  onProfile: () => void;
  onLanguage: () => void;
};

/** Voice-first home: one big mic, a few things to try saying, and a box to type if needed. */
export function HomeScreen({ worker, machine, shift, recent, session: s, onVoice, onRequests, onProfile, onLanguage }: Props) {
  const t = strings(s.language);
  const [draft, setDraft] = useState('');
  const supervisor = worker.role !== 'operator';
  const examples = supervisor ? [t.exSup1, t.exSup2, t.exSup3] : [t.ex1, t.ex2, t.ex3];

  const ask = (text: string) => { s.startWith(text); onVoice(); };
  const send = () => { if (!draft.trim()) return; ask(draft.trim()); setDraft(''); };
  const talk = () => { if (!s.active) s.start(); onVoice(); };

  return (
    <ScreenBg>
      <VideoBackdrop height="62%" fade={0.65} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable onPress={onProfile} accessibilityRole="button" accessibilityLabel={t.profile}>
              <Avatar name={worker.name} size={52} />
            </Pressable>
            <View style={styles.headerRight}>
              <Pressable onPress={onLanguage} accessibilityRole="button" accessibilityLabel={t.language}
                style={({ pressed }) => [styles.pill, shadows.card, pressed && { opacity: 0.85 }]}>
                <Globe size={16} color={colors.primary} strokeWidth={2} />
                <Text style={styles.pillText}>{languageLabel[s.language]}</Text>
              </Pressable>
              <View style={[styles.pill, styles.gemini, shadows.card]}>
                <Sparkles size={16} color={colors.g2} strokeWidth={2} />
                <Text style={[styles.pillText, { color: colors.g2 }]}>{t.poweredBy}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.hello}>{t.hello} {worker.name.split(' ')[0]} 👋</Text>
          <Text style={styles.title}>{t.homeTitle}</Text>
          {!!machine && <Text style={styles.meta}>● {machine}{shift ? ` · ${shift}` : ''}</Text>}

          <View style={styles.micArea}>
            <VoiceMic mood={s.active ? (s.phase === 'speaking' ? 'speaking' : 'listening') : 'idle'} level={s.micLevel} size={108}
              label={t.tapAndSpeak} onPress={talk} />
            <Text style={styles.micLabel}>{t.tapAndSpeak}</Text>
          </View>

          <Text style={styles.section}>{t.trySaying}</Text>
          <View style={styles.examples}>
            {examples.map((e) => (
              <Pressable key={e} onPress={() => ask(e)} accessibilityRole="button"
                style={({ pressed }) => [styles.example, shadows.card, pressed && { transform: [{ scale: 0.98 }] }]}>
                <Mic size={16} color={colors.primary} strokeWidth={2} />
                <Text style={styles.exampleText} numberOfLines={2}>“{e}”</Text>
              </Pressable>
            ))}
          </View>

          {recent.length > 0 && (
            <>
              <View style={styles.sectionRow}>
                <Text style={styles.section}>{t.recent}</Text>
                <Pressable onPress={onRequests} hitSlop={12} accessibilityRole="button"><Text style={styles.seeAll}>{t.seeAll}</Text></Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
                {recent.slice(0, 6).map((r) => (
                  <Pressable key={r.id} onPress={onRequests} style={[styles.chip, shadows.card]}>
                    <View style={[styles.dot, { backgroundColor: statusColor[r.status] ?? colors.muted }]} />
                    <Text style={styles.chipText}>{r.id} · {r.machine_id}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
        </ScrollView>

        <View style={[styles.ask, shadows.raised]}>
          <TextInput autoCorrect={false} spellCheck={false} value={draft} onChangeText={setDraft} placeholder={t.askAnything}
            placeholderTextColor={colors.placeholder} style={styles.askInput} returnKeyType="send" onSubmitEditing={send} accessibilityLabel={t.askAnything} />
          <IconButton icon={Mic} label={t.tapToTalk} onPress={talk} size={40} />
          <IconButton icon={Send} label={t.send} onPress={send} size={42} tone="primary" disabled={!draft.trim()} />
        </View>
      </KeyboardAvoidingView>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space(5), paddingTop: space(2), paddingBottom: space(4) },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerRight: { flexDirection: 'row', gap: space(2) },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, paddingHorizontal: 12, height: 40, borderRadius: radius.pill },
  gemini: { backgroundColor: '#F4EEFB' },
  pillText: { ...type.label, color: colors.primary, fontWeight: '600' },
  hello: { ...type.title, color: colors.text, marginTop: space(6) },
  title: { ...type.title, color: colors.textSoft, fontWeight: '400' },
  meta: { ...type.caption, color: colors.ok, marginTop: space(2) },
  micArea: { alignItems: 'center', marginTop: space(4) },
  micLabel: { ...type.bodyStrong, color: colors.text, marginTop: -space(4) },
  section: { ...type.heading, fontSize: 17, color: colors.text, marginTop: space(6), marginBottom: space(3) },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  seeAll: { ...type.label, color: colors.textSoft },
  examples: { gap: space(2) },
  example: { flexDirection: 'row', alignItems: 'center', gap: space(3), backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16 },
  exampleText: { ...type.body, color: colors.text, flex: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: 14, height: 40 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { ...type.label, color: colors.text },
  ask: { flexDirection: 'row', alignItems: 'center', gap: space(2), marginHorizontal: space(4), marginBottom: space(3), backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg, paddingLeft: space(4), paddingRight: space(2), paddingVertical: space(2) },
  askInput: { flex: 1, ...type.body, color: colors.text, minHeight: 44 },
});
