import { useCallback, useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { strings } from '../i18n';
import { colors, priorityColor, radius, statusColor } from '../theme';
import type { Lang, Ticket } from '../types';

type Props = { token: string; lang: Lang; refreshKey: number };

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  return `${Math.round(m / 1440)}d`;
};

export function RequestsScreen({ token, lang, refreshKey }: Props) {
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
    <View style={{ flex: 1 }}>
      <Text style={styles.h1}>{t.requests}</Text>
      {err && <Text style={styles.err}>{err}</Text>}
      <FlatList
        data={tickets}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>{t.noRequests}</Text> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => openTicket(item.id)}>
            <View style={styles.row}>
              <Text style={styles.id}>{item.id}</Text>
              <View style={[styles.pill, { backgroundColor: (statusColor[item.status] ?? colors.muted) + '22', borderColor: statusColor[item.status] ?? colors.muted }]}>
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
                {open.linked_ticket_ids.length > 0 && <Text style={[styles.meta, { color: '#FF7A45' }]}>{t.linked}: {open.linked_ticket_ids.join(', ')}</Text>}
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
            <Pressable style={styles.close} onPress={() => setOpen(null)}><Text style={styles.closeText}>OK</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { color: colors.text, fontSize: 26, fontWeight: '800', paddingHorizontal: 20, paddingTop: 8 },
  err: { color: colors.danger, paddingHorizontal: 20, marginTop: 6 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 80, fontSize: 16, paddingHorizontal: 30, lineHeight: 24 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { color: colors.text, fontWeight: '800', fontSize: 20, fontVariant: ['tabular-nums'] },
  pill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  pillText: { fontWeight: '700', fontSize: 12, textTransform: 'capitalize' },
  desc: { color: colors.text, fontSize: 15, lineHeight: 21 },
  meta: { color: colors.muted, fontSize: 13, textTransform: 'capitalize', marginTop: 2 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#000a' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 22, maxHeight: '80%', gap: 8 },
  sheetId: { color: colors.text, fontSize: 32, fontWeight: '900', marginBottom: 6 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 16, marginBottom: 8 },
  hist: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  histStatus: { color: colors.text, fontWeight: '700', textTransform: 'capitalize' },
  close: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  closeText: { color: colors.accentInk, fontWeight: '800', fontSize: 16 },
});
