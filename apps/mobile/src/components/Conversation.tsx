import { useEffect, useRef } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { colors, radius, font } from '../theme';
import { toolText } from '../i18n';
import { ReceiptCard } from './ReceiptCard';
import type { Lang, Message, Receipt, TimelineItem } from '../types';

type Item =
  | { kind: 'msg'; at: number; m: Message }
  | { kind: 'tool'; at: number; t: TimelineItem }
  | { kind: 'receipt'; at: number; r: Receipt };

type Props = { messages: Message[]; timeline: TimelineItem[]; receipts: Receipt[]; lang: Lang; placeholder: string };

/** Transcript, tool actions and receipts interleaved in arrival order. */
export function Conversation({ messages, timeline, receipts, lang, placeholder }: Props) {
  const scroll = useRef<ScrollViewInstance>(null);
  const order = useRef(new Map<string, number>());
  const stamp = (key: string) => {
    if (!order.current.has(key)) order.current.set(key, order.current.size);
    return order.current.get(key)!;
  };

  const items: Item[] = [
    ...messages.map((m) => ({ kind: 'msg' as const, at: stamp(`m:${m.id}`), m })),
    ...timeline.map((t) => ({ kind: 'tool' as const, at: stamp(`t:${t.id}`), t })),
    ...receipts.map((r) => ({ kind: 'receipt' as const, at: stamp(`r:${r.ticket_id ?? r.request_id ?? r.notification_id}`), r })),
  ].sort((a, b) => a.at - b.at);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(id);
  }, [items.length, messages[messages.length - 1]?.text]);

  if (!items.length) {
    return <View style={styles.empty}><Text style={styles.placeholder}>{placeholder}</Text></View>;
  }

  return (
    <ScrollView ref={scroll} style={styles.list} contentContainerStyle={{ padding: 16, gap: 10 }}>
      {items.map((it) => {
        if (it.kind === 'msg') {
          const user = it.m.role === 'user';
          return (
            <View key={`m${it.m.id}`} style={[styles.bubble, user ? styles.user : styles.agent]}>
              <Text textBreakStrategy="simple" style={[styles.text, user && { color: colors.onPrimary }]}>{it.m.text.trim()}</Text>
            </View>
          );
        }
        if (it.kind === 'tool') {
          const label = toolText(it.t.name, lang);
          const c = it.t.state === 'failed' ? colors.danger : it.t.state === 'ok' ? colors.ok : colors.muted;
          return (
            <View key={`t${it.t.id}`} style={styles.tool}>
              {it.t.state === 'running' ? <ActivityIndicator size="small" color={colors.muted} /> : <Text style={{ color: c, fontFamily: font.bold }}>{it.t.state === 'ok' ? '✓' : '!'}</Text>}
              <Text style={[styles.toolText, { color: c }]}>
                {label}{it.t.state === 'failed' && it.t.error ? ` · ${it.t.error.replace(/_/g, ' ')}` : ''}
              </Text>
            </View>
          );
        }
        return <ReceiptCard key={`r${it.at}`} receipt={it.r} lang={lang} />;
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: 32 },
  placeholder: { color: colors.muted, fontSize: 16, textAlign: 'center', lineHeight: 24 },
  bubble: { maxWidth: '86%', borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 11 },
  user: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  agent: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  text: { color: colors.text, fontSize: 17, lineHeight: 25 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', paddingVertical: 2 },
  toolText: { fontSize: 13, fontFamily: font.semibold },
});
