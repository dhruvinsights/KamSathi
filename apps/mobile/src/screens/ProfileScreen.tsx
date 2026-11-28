import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { ChevronLeft, Globe, GraduationCap, LogOut } from 'lucide-react-native';
import { languageLabel, strings } from '../i18n';
import { Avatar, Button, Card, IconButton, ScreenBg } from '../components/ui';
import { Wordmark } from '../components/brand/Wordmark';
import { colors, space, type, font } from '../theme';
import type { Lang, Worker } from '../types';

type Props = { worker: Worker; lang: Lang; machine?: string; shift?: string; site?: string; onBack: () => void; onSignOut: () => void; onTeach: () => void; onLanguage: () => void };

export function ProfileScreen({ worker, lang, machine, shift, site, onBack, onSignOut, onTeach, onLanguage}: Props) {
  const t = strings(lang);
  const rows: [string, string | undefined][] = [
    [t.workerId, worker.id],
    [t.department, worker.department],
    [t.machine, machine],
    [t.shift, shift],
    [t.site, site],
    [t.language, languageLabel[worker.preferred_language]],
  ];
  return (
    <ScreenBg>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t.back} onPress={onBack} size={44} />
        <Text style={styles.h1}>{t.profile}</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.top}>
          <Avatar name={worker.name} size={104} kind={worker.avatar} />
          <Text style={styles.name}>{worker.name}</Text>
          <Text style={styles.role}>{worker.role}</Text>
        </View>
        <Card style={{ paddingVertical: space(2) }}>
          {rows.filter(([, v]) => !!v).map(([k, v], i) => (
            <View key={k} style={[styles.row, i > 0 && styles.divider]}>
              <Text style={styles.k}>{k}</Text>
              <Text style={styles.v} numberOfLines={2}>{v}</Text>
            </View>
          ))}
        </Card>
        <Button label={t.teachAgain} icon={GraduationCap} onPress={onTeach} style={{ marginTop: space(6) }} />
        <Button label={t.language} icon={Globe} variant="secondary" onPress={onLanguage} style={{ marginTop: space(3) }} />
        <Button label={t.logout} icon={LogOut} variant="secondary" onPress={onSignOut} style={{ marginTop: space(3) }} />
        <View style={styles.footer}>
          <Wordmark size="sm" />
          <Text style={styles.version}>v{Constants.expoConfig?.version ?? '—'}</Text>
        </View>
      </ScrollView>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(5), paddingTop: space(2) },
  h1: { ...type.heading, color: colors.text, fontFamily: font.medium },
  wrap: { padding: space(5), paddingBottom: space(10) },
  top: { alignItems: 'center', marginVertical: space(6) },
  name: { ...type.title, color: colors.text, marginTop: space(4) },
  role: { ...type.label, color: colors.muted, textTransform: 'capitalize', marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space(3), gap: space(4) },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  k: { ...type.label, color: colors.muted },
  v: { ...type.label, color: colors.text, fontFamily: font.semibold, flexShrink: 1, textAlign: 'right' },
  footer: { alignItems: 'center', marginTop: space(10), gap: space(2) },
  version: { ...type.caption, color: colors.placeholder },
});
