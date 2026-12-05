import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Ear, GraduationCap, Menu, Mic, Plus, Send, Siren } from 'lucide-react-native';
import { GeminiBadge } from '../components/GeminiBadge';
import { moodFor, Sathi } from '../components/Sathi';
import { VoiceMic } from '../components/VoiceMic';
import { strings } from '../i18n';
import { LEARN } from '../i18n-langs';
import { Avatar, Gloss, IconButton, ScreenBg, Sunken } from '../components/ui';
import { colors, radius, shadows, space, statusColor, type, font } from '../theme';
import type { Session } from './VoiceChatScreen';
import type { Ticket, Worker } from '../types';

type Props = {
  worker: Worker;
  recent: Ticket[];
  session: Session;
  onVoice: () => void;
  onRequests: () => void;
  onMenu: () => void;
  onSos: () => void;
  /** Opens the short voice tour ("learn to use KamSathi"). */
  onLearn: () => void;
  /** True while the phone is listening for "Hi KamSathi". */
  wakeListening?: boolean;
};

/** Voice-first home: greet, one orb to tap and talk, a few things to try, and a box to type. */
export function HomeScreen({ worker, recent, session: s, onVoice, onRequests, onMenu, onSos, onLearn, wakeListening }: Props) {
  const t = strings(s.language);
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState('');
  const supervisor = worker.role !== 'operator';
  const examples = supervisor ? [t.exSup1, t.exSup2, t.exSup3] : [t.ex1h, t.ex2h, t.ex3h];

  const ask = (text: string) => { s.startWith(text); onVoice(); };
  const send = () => { if (!draft.trim()) return; ask(draft.trim()); setDraft(''); };
  const talk = () => { if (!s.active) s.start(); onVoice(); };
  const orb = Math.min(190, width * 0.46);

  return (
    <ScreenBg>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <Pressable onPress={onMenu} accessibilityRole="button" accessibilityLabel={t.menu} hitSlop={8} style={({ pressed }) => [styles.me, pressed && { opacity: 0.85 }]}>
            <Avatar name={worker.name} size={48} kind={worker.avatar} />
            <View style={styles.menuDot}><Menu size={11} color={colors.text} strokeWidth={2.4} /></View>
          </Pressable>
          <Pressable onPress={onLearn} accessibilityRole="button" accessibilityLabel={LEARN[s.language] ?? LEARN.en} hitSlop={6}
            style={({ pressed }) => [styles.learn, pressed && { transform: [{ scale: 0.96 }] }]}>
            <GraduationCap size={15} color={colors.primary} strokeWidth={2} />
            <Text style={styles.learnText} numberOfLines={1}>{LEARN[s.language] ?? LEARN.en}</Text>
          </Pressable>
          <Pressable onPress={onSos} accessibilityRole="button" accessibilityLabel={t.sosTitle} hitSlop={8}
            style={({ pressed }) => pressed && { transform: [{ scale: 0.96 }] }}>
            <Gloss tone="glass" radius={radius.pill}>
              <View style={styles.sos}><Siren size={17} color={colors.danger} strokeWidth={2} /><Text style={styles.sosText} numberOfLines={1}>{t.sos}</Text></View>
            </Gloss>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.hello}>{t.hello} {worker.name.split(' ')[0]} 👋</Text>
          <Text style={styles.title}>{t.homeTitle}</Text>

          <Pressable onPress={talk} accessibilityRole="button" accessibilityLabel={t.tapAndSpeak} style={styles.hero}>
            <Sathi size={orb} mood={s.active ? moodFor(s.phase, { muted: s.muted }) : 'idle'} greet />
            <View style={styles.heroLabel}>
              <VoiceMic mood={!s.active ? 'idle' : s.muted ? 'muted' : s.phase === 'speaking' ? 'speaking' : s.phase === 'listening' ? 'listening' : 'thinking'}
                level={s.micLevel} size={64} onPress={talk} label={t.tapAndSpeak} />
              {wakeListening
                ? <View style={styles.wake} accessibilityLiveRegion="polite"><Ear size={15} color={colors.primary} /><Text style={styles.wakeText} numberOfLines={1}>{t.wakeHint}</Text></View>
                : <GeminiBadge />}
            </View>
          </Pressable>

          <Text style={styles.section} numberOfLines={1}>{t.trySaying}</Text>
          <View style={styles.chips}>
            {examples.map((e) => (
              <Pressable key={e} onPress={() => ask(e)} accessibilityRole="button"
                style={({ pressed }) => [styles.chip, pressed && { transform: [{ scale: 0.97 }] }]}>
                <Text style={styles.chipText} numberOfLines={1}>{e}</Text>
              </Pressable>
            ))}
          </View>

          {recent.length > 0 && (
            <>
              <View style={styles.sectionRow}>
                <Text style={styles.section} numberOfLines={1}>{t.recent}</Text>
                <Pressable onPress={onRequests} hitSlop={12} accessibilityRole="button"><Text style={styles.seeAll} numberOfLines={1}>{t.seeAll}</Text></Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
                {recent.slice(0, 6).map((r) => (
                  <Pressable key={r.id} onPress={onRequests} style={styles.chip}>
                    <View style={[styles.dot, { backgroundColor: statusColor[r.status] ?? colors.muted }]} />
                    <Text style={styles.chipText} numberOfLines={1}>{r.id} · {r.machine_name ?? r.machine_id}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
        </ScrollView>

        <Sunken style={styles.ask}>
          <TextInput autoCorrect={false} spellCheck={false} value={draft} onChangeText={setDraft} placeholder={t.askAnything}
            placeholderTextColor={colors.placeholder} style={styles.askInput} returnKeyType="send" onSubmitEditing={send}
            accessibilityLabel={t.askAnything} multiline maxLength={500} submitBehavior="submit" />
          <View style={styles.askRow}>
            <IconButton icon={Plus} label={t.menu} onPress={onMenu} size={40} />
            <View style={{ flex: 1 }} />
            <IconButton icon={Mic} label={t.tapToTalk} onPress={talk} size={40} />
            <IconButton icon={Send} label={t.send} onPress={send} size={44} tone="primary" disabled={!draft.trim()} />
          </View>
        </Sunken>
      </KeyboardAvoidingView>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(5), paddingTop: space(2) },
  learn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, flexShrink: 1,
    marginHorizontal: space(2), backgroundColor: colors.surface, borderWidth: 1, borderColor: '#E6E8FF', ...shadows.card },
  learnText: { ...type.label, fontFamily: font.medium, color: colors.primary, flexShrink: 1 },
  sos: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16 },
  sosText: { ...type.label, color: colors.danger, fontFamily: font.semibold, letterSpacing: 0.4 },
  me: { width: 52, height: 52, justifyContent: 'center' },
  menuDot: { position: 'absolute', right: -2, bottom: -1, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', ...shadows.glass },
  wrap: { paddingHorizontal: space(5), paddingTop: space(5), paddingBottom: space(4) },
  hello: { ...type.title, color: colors.text, fontFamily: font.regular },
  title: { ...type.title, color: colors.textSoft, fontFamily: font.regular },
  hero: { alignItems: 'center', marginTop: space(4) },
  heroLabel: { alignItems: 'center', gap: space(2), marginTop: space(2) },
  wake: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.primarySoft },
  wakeText: { ...type.caption, color: colors.primary, fontFamily: font.medium },
  tap: { ...type.bodyStrong, fontFamily: font.medium, color: colors.text },
  section: { ...type.heading, fontSize: 17, color: colors.text, marginTop: space(6), marginBottom: space(3) },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  seeAll: { ...type.label, color: colors.textSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  recentRow: { gap: space(2), paddingVertical: 4, paddingHorizontal: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: 16, height: 42,
    borderWidth: 1, borderColor: '#EEF0F5', ...shadows.card },
  chipText: { ...type.label, color: colors.text, fontFamily: font.regular },
  dot: { width: 8, height: 8, borderRadius: 4 },
  ask: { marginHorizontal: space(4), marginBottom: space(3), paddingTop: space(3), paddingHorizontal: space(3), paddingBottom: space(3), gap: space(2) },
  askInput: { ...type.body, color: colors.text, minHeight: 36, maxHeight: 110, paddingHorizontal: space(1), paddingVertical: 4 },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
});
