import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeftRight, ArrowUpRight, ClipboardList, Globe, Mic, Send, ShieldAlert, Wrench, type LucideIcon } from 'lucide-react-native';
import { languageLabel, strings } from '../i18n';
import { Avatar, IconButton, ScreenBg } from '../components/ui';
import { colors, radius, shadows, space, statusColor, type } from '../theme';
import type { Session } from './VoiceChatScreen';
import type { Lang, Ticket, Worker } from '../types';

type Props = {
  worker: Worker;
  machine?: string;
  shift?: string;
  recent: Ticket[];
  session: Session;
  onVoice: () => void;
  onRequests: () => void;
  onProfile: () => void;
};

const LANGS: Lang[] = ['hi', 'hinglish', 'en'];

export function HomeScreen({ worker, machine, shift, recent, session: s, onVoice, onRequests, onProfile }: Props) {
  const t = strings(s.language);
  const [draft, setDraft] = useState('');

  const tiles: { icon: LucideIcon; label: string; prompt: string }[] = [
    { icon: Wrench, label: t.tileReport, prompt: t.promptReport },
    { icon: ArrowLeftRight, label: t.tileReassign, prompt: t.promptReassign },
    { icon: ClipboardList, label: t.tileStatus, prompt: t.promptStatus },
    { icon: ShieldAlert, label: t.tileSafety, prompt: t.promptSafety },
  ];

  const ask = (text: string) => { s.startWith(text); onVoice(); };
  const send = () => {
    if (!draft.trim()) return;
    s.sendText(draft);
    setDraft('');
    onVoice();
  };
  const talk = () => { if (!s.active) s.start(); onVoice(); };
  const cycleLang = () => setLangSafe(LANGS[(LANGS.indexOf(s.language) + 1) % LANGS.length]!);
  const setLangSafe = (l: Lang) => { if (!s.active) s.setLanguage(l); };

  return (
    <ScreenBg>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable onPress={onProfile} accessibilityRole="button" accessibilityLabel={t.profile}>
              <Avatar name={worker.name} size={52} />
            </Pressable>
            <Pressable onPress={cycleLang} disabled={s.active} accessibilityRole="button" accessibilityLabel={t.language}
              style={({ pressed }) => [styles.langPill, shadows.card, pressed && { opacity: 0.85 }, s.active && { opacity: 0.5 }]}>
              <Globe size={18} color={colors.primary} strokeWidth={2} />
              <Text style={styles.langText}>{languageLabel[s.language]}</Text>
            </Pressable>
          </View>

          <Text style={styles.hello}>{t.hello} {worker.name.split(' ')[0]},</Text>
          <Text style={styles.title}>{t.homeTitle}</Text>
          {!!(machine || shift) && (
            <View style={styles.context}>
              <View style={styles.liveDot} />
              <Text style={styles.contextText} numberOfLines={1}>{[machine, shift].filter(Boolean).join(' · ')}</Text>
            </View>
          )}

          <View style={styles.grid}>
            {tiles.map(({ icon: Icon, label, prompt }) => (
              <Pressable key={label} onPress={() => ask(prompt)} accessibilityRole="button" accessibilityLabel={label}
                style={({ pressed }) => [styles.tile, shadows.card, pressed && { transform: [{ scale: 0.97 }] }]}>
                <View style={styles.tileTop}>
                  <Icon size={26} color={colors.text} strokeWidth={1.6} />
                  <View style={styles.arrow}><ArrowUpRight size={16} color={colors.textSoft} strokeWidth={1.8} /></View>
                </View>
                <Text style={styles.tileLabel} numberOfLines={2}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.sectionHead}>
            <Text style={styles.section}>{t.recent}</Text>
            <Pressable onPress={onRequests} hitSlop={10} accessibilityRole="button"><Text style={styles.seeAll}>{t.seeAll}</Text></Pressable>
          </View>
          {recent.length === 0 ? (
            <Text style={styles.empty}>{t.noRecent}</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recent}>
              {recent.slice(0, 6).map((r) => (
                <Pressable key={r.id} onPress={onRequests} style={({ pressed }) => [styles.recentChip, pressed && { opacity: 0.85 }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor[r.status] ?? colors.muted }]} />
                  <Text style={styles.recentText} numberOfLines={1}>{r.id} · {r.machine_name ?? r.machine_id}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          <View style={[styles.composer, shadows.card]}>
            <TextInput autoCorrect={false} spellCheck={false}
              value={draft}
              onChangeText={setDraft}
              placeholder={t.askAnything}
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              multiline
              maxLength={500}
              accessibilityLabel={t.askAnything}
            />
            <View style={styles.composerRow}>
              <View style={{ flex: 1 }} />
              <IconButton icon={Mic} label={t.speak} onPress={talk} size={42} />
              <IconButton icon={Send} label={t.send} onPress={send} size={42} tone="primary" disabled={!draft.trim()} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space(5), paddingTop: space(2), paddingBottom: space(6) },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  langPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderRadius: radius.pill,
    paddingHorizontal: 16, height: 44,
  },
  langText: { ...type.label, color: colors.primary, fontWeight: '600' },
  hello: { ...type.title, color: colors.text, marginTop: space(6) },
  title: { ...type.title, color: colors.textSoft, fontWeight: '500' },
  context: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space(3) },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gGreen },
  contextText: { ...type.label, color: colors.muted, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3), marginTop: space(6) },
  tile: {
    flexBasis: '47%', flexGrow: 1, height: 148, backgroundColor: colors.surface, borderRadius: radius.lg,
    padding: space(4), justifyContent: 'space-between',
  },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  arrow: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center',
  },
  tileLabel: { ...type.bodyStrong, color: colors.text, fontWeight: '500' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space(7) },
  section: { ...type.heading, color: colors.text, fontWeight: '500' },
  seeAll: { ...type.label, color: colors.textSoft },
  empty: { ...type.label, color: colors.muted, marginTop: space(3) },
  recent: { gap: 8, paddingVertical: space(3) },
  recentChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 10, maxWidth: 260,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  recentText: { ...type.label, color: colors.textSoft },
  composer: {
    marginTop: space(3), backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, padding: space(3),
    borderWidth: 1, borderColor: colors.border,
  },
  input: { ...type.body, color: colors.text, minHeight: 48, maxHeight: 120, paddingHorizontal: space(1), paddingTop: space(1) },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
