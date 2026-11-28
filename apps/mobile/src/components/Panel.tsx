import type { ReactNode } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { IconButton, ScreenBg } from './ui';
import { VideoBackdrop } from './VideoBackdrop';
import { colors, radius, shadows, space, statusColor, type, font } from '../theme';

/** One feature panel opened from the side menu: header, scrollable content, actions pinned at the bottom. */
/**
 * `art`: the team's 3D artwork, faint, filling the free space below the content.
 * `video`: the brand animation as a very faint wash behind the top of the panel.
 */
export function Panel({ title, onBack, backLabel, refreshing = false, onRefresh, footer, children, art, video }: {
  title: string; onBack: () => void; backLabel: string; refreshing?: boolean; onRefresh?: () => void; footer?: ReactNode; children: ReactNode;
  art?: ImageSourcePropType; video?: boolean;
}) {
  return (
    <ScreenBg>
      {video && <VideoBackdrop height="45%" opacity={0.16} fade={0.9} />}
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={backLabel} onPress={onBack} size={46} />
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <View style={{ width: 46 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}>
        {children}
        {!!art && (
          <View style={styles.art} pointerEvents="none">
            <Image source={art} style={styles.artImg} accessibilityElementsHidden />
          </View>
        )}
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </ScreenBg>
  );
}

export function Group({ title, children, right }: { title?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ marginTop: space(5) }}>
      {(title || right) && <View style={styles.groupHead}>{!!title && <Text style={styles.groupTitle} numberOfLines={1}>{title}</Text>}{right}</View>}
      <View style={styles.group}>{children}</View>
    </View>
  );
}

export function Line({ label, value, sub, last }: { label: string; value?: string | null; sub?: string | null; last?: boolean }) {
  return (
    <View style={[styles.line, !last && styles.lineBorder]}>
      <Text style={styles.lineLabel}>{label}</Text>
      {!!value && <Text style={styles.lineValue}>{value}</Text>}
      {!!sub && <Text style={styles.lineSub}>{sub}</Text>}
    </View>
  );
}

export function Stats({ items }: { items: { label: string; value: string | number; tone?: string }[] }) {
  return (
    <View style={styles.stats}>
      {items.map((i, n) => (
        <View key={i.label} style={[styles.stat, n > 0 && styles.statBorder]}>
          <Text style={[styles.statValue, i.tone ? { color: i.tone } : null]}>{i.value}</Text>
          <Text style={styles.statLabel} numberOfLines={1}>{i.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function StatusRow({ id, title, sub, status, last }: { id: string; title: string; sub?: string | null; status: string; last?: boolean }) {
  return (
    <View style={[styles.line, !last && styles.lineBorder, { flexDirection: 'row', alignItems: 'center', gap: space(3) }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.lineLabel}><Text style={{ color: colors.primary, fontFamily: font.semibold }}>{id}</Text> · {title}</Text>
        {!!sub && <Text style={styles.lineSub} numberOfLines={2}>{sub}</Text>}
      </View>
      <View style={[styles.pill, { backgroundColor: `${statusColor[status] ?? colors.muted}1A` }]}>
        <Text style={[styles.pillText, { color: statusColor[status] ?? colors.muted }]} numberOfLines={1}>{status.replace(/_/g, ' ')}</Text>
      </View>
    </View>
  );
}

export const Empty = ({ text }: { text: string }) => <Text style={styles.empty}>{text}</Text>;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(5), paddingTop: space(2) },
  title: { ...type.heading, fontSize: 18, color: colors.text, fontFamily: font.medium, flex: 1, textAlign: 'center' },
  body: { paddingHorizontal: space(5), paddingBottom: space(8), flexGrow: 1 },
  art: { flexGrow: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', paddingTop: space(6) },
  artImg: { width: 180, height: 180, opacity: 0.3 },
  footer: { paddingHorizontal: space(5), paddingTop: space(2), paddingBottom: space(3), gap: space(3) },
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space(2), paddingHorizontal: space(1) },
  groupTitle: { ...type.label, color: colors.muted, fontFamily: font.medium },
  group: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: '#EEF0F5', ...shadows.card, overflow: 'hidden' },
  line: { paddingHorizontal: space(4), paddingVertical: space(3) + 2 },
  lineBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  lineLabel: { ...type.body, color: colors.text },
  lineValue: { ...type.bodyStrong, color: colors.text, marginTop: 2 },
  lineSub: { ...type.label, color: colors.muted, fontFamily: font.regular, marginTop: 2 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, paddingVertical: space(4), alignItems: 'center' },
  statBorder: { borderLeftWidth: 1, borderLeftColor: colors.border },
  statValue: { fontFamily: font.medium, fontSize: 26, lineHeight: 32, color: colors.text },
  statLabel: { ...type.caption, color: colors.muted },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { ...type.caption, textTransform: 'capitalize' },
  empty: { ...type.body, color: colors.muted, padding: space(4) },
});
