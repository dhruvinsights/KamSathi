import { useCallback, useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, Image } from 'react-native';
import { art } from '../assets';
import { ChevronLeft } from 'lucide-react-native';
import { api } from '../api';
import { strings } from '../i18n';
import { Button, IconButton, ScreenBg } from '../components/ui';
import { colors, priorityColor, radius, shadows, space, statusColor, type, font } from '../theme';
import type { Lang, Ticket } from '../types';

type Props = { token: string; lang: Lang; refreshKey: number; onBack: () => void };

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  return `${Math.round(m / 1440)}d`;
};

export function RequestsScreen({ token, lang, refreshKey, onBack }: Props) {
  const t = strings(lang);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<Ticket | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setTickets(await api.tickets(token)); setErr(null); } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  }, [token]);
  useEffect(() => { load(); }, [load, refreshKey]);

  const openTicket = async (id: string) => {
    try { setOpen(await api.ticket(token, id)); } catch (e) { setErr((e as Error).message); }
  };

  return (
    <ScreenBg>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t.back} onPress={onBack} size={46} />
        <Text style={styles.h1} numberOfLines={1}>{t.machineTickets}</Text>
        <View style={{ width: 46 }} />
      </View>
      {err && <Text style={styles.err}>{err}</Text>}
      <FlatList
        data={tickets}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: space(5), gap: space(3), flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} colors={[colors.primary]} />}
        ListFooterComponent={tickets.length > 0 ? (
          <View style={styles.footArt} pointerEvents="none">
            <Image source={art.mascotSuccess} style={styles.footImg} accessibilityElementsHidden />
          </View>
        ) : undefined}
        ListFooterComponentStyle={{ flexGrow: 1 }}
        ListEmptyComponent={!loading ? (
          <View style={{ alignItems: 'center' }}>
            <Image source={art.mascotEmpty} style={{ width: 180, height: 180, marginTop: 40 }} accessibilityElementsHidden />
            <Text style={[styles.empty, { marginTop: 8 }]}>{t.noRequests}</Text>
          </View>
        ) : undefined}
        renderItem={({ item }) => (
          <Pressable style={({ pressed }) => [styles.card, shadows.card, pressed && { opacity: 0.9 }]} onPress={() => openTicket(item.id)}>
            <View style={styles.row}>
              <Text style={styles.id}>{item.id}</Text>
              <View style={[styles.pill, { backgroundColor: (statusColor[item.status] ?? colors.muted) + '1A' }]}>
                <Text style={[styles.pillText, { color: statusColor[item.status] ?? colors.muted }]}>{item.status.replace('_', ' ')}</Text>
              </View>
            </View>
            <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>
            <View style={styles.row}>
              <Text style={styles.meta}>{item.machine_id} · {ago(item.created_at)}</Text>
              <Text style={[styles.meta, { color: priorityColor[item.priority] }]}>
                {item.priority}{item.recurring ? ` · ${t.recurring}` : ''}
              </Text>
            </View>
          </Pressable>
        )}
      />
      <Modal visible={!!open} animationType="slide" transparent onRequestClose={() => setOpen(null)}>
        <View style={styles.sheetWrap}>
          <View style={styles.sheet}>
            {open && (
              <ScrollView>
                <Text style={styles.sheetId}>{open.id}</Text>
                <Text style={styles.desc}>{open.description}</Text>
                <Text style={styles.meta}>{open.machine_name} · {t.assignedTo}: {open.assignee_name ?? '—'}</Text>
                {open.linked_ticket_ids.length > 0 && <Text style={[styles.meta, { color: colors.warn }]}>{t.linked}: {open.linked_ticket_ids.join(', ')}</Text>}
                <Text style={[styles.section]}>{t.history}</Text>
                {open.history?.map((h, i) => (
                  <View key={i} style={styles.hist}>
                    <View style={[styles.dot, { backgroundColor: statusColor[h.status] ?? colors.muted }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.histStatus}>{h.status.replace('_', ' ')} · {new Date(h.at).toLocaleString()}</Text>
                      {!!h.note && <Text style={styles.meta}>{h.note}</Text>}
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
            <Button label="OK" onPress={() => setOpen(null)} style={{ marginTop: space(2) }} />
          </View>
        </View>
      </Modal>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(5), paddingTop: space(2) },
  h1: { ...type.heading, fontSize: 18, color: colors.text, fontFamily: font.medium, flex: 1, textAlign: 'center' },
  footArt: { flexGrow: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center' },
  footImg: { width: 170, height: 170, opacity: 0.3 },
  err: { ...type.label, color: colors.danger, paddingHorizontal: space(5), marginTop: space(2) },
  empty: { ...type.body, color: colors.muted, textAlign: 'center', marginTop: 80, paddingHorizontal: 30 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space(4), gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { ...type.heading, color: colors.text, fontVariant: ['tabular-nums'] },
  pill: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  pillText: { ...type.caption, fontFamily: font.semibold, textTransform: 'capitalize' },
  desc: { ...type.body, fontSize: 15, lineHeight: 22, color: colors.textSoft },
  meta: { ...type.caption, fontSize: 13, color: colors.muted, textTransform: 'capitalize', marginTop: 2 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space(6), maxHeight: '80%', gap: 8 },
  sheetId: { ...type.display, color: colors.text, marginBottom: 6 },
  section: { ...type.caption, color: colors.muted, letterSpacing: 1, textTransform: 'uppercase', marginTop: 16, marginBottom: 8 },
  hist: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  histStatus: { ...type.label, color: colors.text, fontFamily: font.semibold, textTransform: 'capitalize' },
});
