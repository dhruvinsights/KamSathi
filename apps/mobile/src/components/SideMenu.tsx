import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Building, CalendarDays, CirclePlay, ClipboardList, Globe, House, LogOut, MessageSquareExclamationPoint, Mic,
  ShieldExclamationPoint, User, type LucideIcon,
} from 'lucide-react-native';
import { Avatar } from './ui';
import { colors, radius, shadows, space, type, font } from '../theme';
import type { AllStrings } from '../i18n';
import type { Worker } from '../types';

export type MenuItem = 'home' | 'voice' | 'requests' | 'hr' | 'complaints' | 'company' | 'sos' | 'language' | 'tour' | 'profile';

type Props = {
  open: boolean; onClose: () => void; onPick: (item: MenuItem) => void; onSignOut: () => void;
  worker: Worker; t: AllStrings; active: MenuItem; badges?: Partial<Record<MenuItem, number>>;
};

/** Side menu: every feature beyond voice and typing, one tap away but out of the way. */
export function SideMenu({ open, onClose, onPick, onSignOut, worker, t, active, badges = {} }: Props) {
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const w = Math.min(340, width * 0.84);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: open ? 1 : 0, duration: open ? 260 : 200, easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic), useNativeDriver: true }).start();
  }, [open, v]);

  const items: { id: MenuItem; label: string; icon: LucideIcon; tint?: string }[] = [
    { id: 'home', label: t.home, icon: House },
    { id: 'voice', label: t.voiceChat, icon: Mic },
    { id: 'requests', label: t.machineTickets, icon: ClipboardList },
    { id: 'hr', label: t.hrLeave, icon: CalendarDays },
    { id: 'complaints', label: t.complaints, icon: MessageSquareExclamationPoint },
    { id: 'company', label: t.companyInfo, icon: Building },
    { id: 'sos', label: t.safetySos, icon: ShieldExclamationPoint, tint: colors.danger },
  ];
  const more: { id: MenuItem; label: string; icon: LucideIcon }[] = [
    { id: 'language', label: t.language, icon: Globe },
    { id: 'tour', label: t.appTour, icon: CirclePlay },
    { id: 'profile', label: t.profile, icon: User },
  ];

  const Row = ({ id, label, icon: Icon, tint }: { id: MenuItem; label: string; icon: LucideIcon; tint?: string }) => {
    const on = active === id;
    return (
      <Pressable onPress={() => onPick(id)} accessibilityRole="button" accessibilityState={{ selected: on }}
        style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && { opacity: 0.7 }]}>
        <Icon size={21} color={tint ?? (on ? colors.primary : colors.textSoft)} strokeWidth={1.7} />
        <Text style={[styles.rowText, on && { color: colors.primary }, tint && { color: tint }]} numberOfLines={1}>{label}</Text>
        {!!badges[id] && <View style={styles.badge}><Text style={styles.badgeText}>{badges[id]}</Text></View>}
      </Pressable>
    );
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: v }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t.close} />
      </Animated.View>
      <Animated.View accessibilityViewIsModal style={[styles.panel, shadows.raised, { width: w, paddingTop: top + space(4), paddingBottom: bottom + space(3),
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-w - 24, 0] }) }] }]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={styles.me}>
            <Avatar name={worker.name} size={52} kind={worker.avatar} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{worker.name}</Text>
              <Text style={styles.meta} numberOfLines={1}>{worker.id} · {worker.department}</Text>
            </View>
          </View>
          <View style={styles.group}>{items.map((i) => <Row key={i.id} {...i} />)}</View>
          <View style={styles.divider} />
          <View style={styles.group}>{more.map((i) => <Row key={i.id} {...i} />)}</View>
          <View style={{ flex: 1 }} />
          <Pressable onPress={onSignOut} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
            <LogOut size={21} color={colors.muted} strokeWidth={1.7} />
            <Text style={[styles.rowText, { color: colors.muted }]} numberOfLines={1}>{t.logout}</Text>
          </Pressable>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: colors.overlay },
  panel: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.surface, borderTopRightRadius: radius.xl, borderBottomRightRadius: radius.xl, paddingHorizontal: space(4) },
  me: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(2), marginBottom: space(5) },
  name: { ...type.bodyStrong, color: colors.text },
  meta: { ...type.caption, color: colors.muted },
  group: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(3), height: 50, borderRadius: radius.md },
  rowOn: { backgroundColor: colors.primarySoft },
  rowText: { ...type.body, fontFamily: font.medium, color: colors.text, flex: 1 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { ...type.caption, color: colors.onPrimary, fontFamily: font.semibold },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: space(3), marginHorizontal: space(3) },
});
