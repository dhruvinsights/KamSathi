import { Sathi } from './Sathi';
import { Image, StyleSheet, Text, View } from 'react-native';
import { art } from '../assets';
import { colors, priorityColor, radius, statusColor, font } from '../theme';
import { strings } from '../i18n';
import type { Lang, Receipt } from '../types';

const titleFor = (r: Receipt, s: ReturnType<typeof strings>) =>
  ({
    maintenance_ticket_created: s.ticketCreated,
    reassignment_approved: s.reassignApproved,
    reassignment_pending_supervisor: s.reassignPending,
    supervisor_notified: s.supervisorNotified,
    leave_applied: s.leaveApplied,
    hr_request_raised: s.hrRaised,
    complaint_filed: s.complaintFiled,
    maintenance_ticket_followed_up: s.ticketFollowedUp,
    maintenance_ticket_reopened: s.ticketReopened,
    complaint_followed_up: s.complaintFollowedUp,
    hr_request_followed_up: s.hrFollowedUp,
  })[r.action] ?? r.action;

export function ReceiptCard({ receipt: r, lang, compact }: { receipt: Receipt; lang: Lang; compact?: boolean }) {
  const s = strings(lang);
  const ref = r.ticket_id ?? r.request_id ?? r.complaint_id ?? (r.notification_id != null ? `N-${r.notification_id}` : '');
  const status = r.status;
  return (
    <View style={[styles.card, compact && { padding: 14 }]} accessible accessibilityLabel={`${titleFor(r, s)} ${ref}`}>
      <View style={styles.head}>
        <View style={styles.mascot}><Sathi size={44} compact mood="happy" /></View>
        <Text style={styles.title} numberOfLines={2}>{titleFor(r, s)}</Text>
      </View>
      {!!ref && <Text style={[styles.ref, compact && { fontSize: 30 }]} selectable>{ref}</Text>}
      <View style={styles.chips}>
        {!!r.priority && <Chip label={`${s.priority}: ${r.priority}`} color={priorityColor[r.priority] ?? colors.muted} />}
        {!!r.severity && <Chip label={r.severity} color={r.severity === 'emergency' ? colors.danger : colors.accent} />}
        <Chip label={`${s.status}: ${status.replace(/_/g, ' ')}`} color={statusColor[status] ?? colors.muted} />
        {r.recurring && <Chip label={s.recurring} color={colors.warn} />}
        {r.anonymous && <Chip label={s.anonymous} color={colors.primary} />}
        {(r.report_count ?? 1) > 1 && <Chip label={`${r.report_count} ${s.reports}`} color={colors.danger} />}
      </View>
      {!compact && (
        <View style={styles.rows}>
          {!!r.machine && <Row k={s.machine} v={r.machine} />}
          {!!r.from_machine && <Row k={s.machine} v={`${r.from_machine} → ${r.to_machine ?? '—'}`} />}
          {!!r.assignee && <Row k={s.assignedTo} v={`${r.assignee} · ${r.assigned_team ?? ''}`} />}
          {!!r.supervisor && <Row k={s.assignedTo} v={r.supervisor} />}
          {r.linked_previous_incident && <Row k={s.linked} v={(r.linked_ticket_ids ?? []).join(', ')} />}
          {!!r.policy_ref && <Row k="Policy" v={r.policy_ref} />}
          {!!r.crm_record && <Row k={r.crm_record.label} v={r.crm_record.number} />}
        </View>
      )}
    </View>
  );
}

const Chip = ({ label, color }: { label: string; color: string }) => (
  <View style={[styles.chip, { borderColor: color }]}><Text style={[styles.chipText, { color }]}>{label}</Text></View>
);
const Row = ({ k, v }: { k: string; v: string }) => (
  <View style={styles.row}><Text style={styles.k}>{k}</Text><Text style={styles.v}>{v}</Text></View>
);

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: '#EEF0F5', shadowColor: '#5B6280', shadowOpacity: 0.07, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.ok, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: colors.onPrimary, fontFamily: font.bold, fontSize: 15 },
  mascot: { width: 44, height: 44, marginLeft: -6 },
  title: { color: colors.text, fontSize: 16, fontFamily: font.semibold, flex: 1 },
  ref: { color: colors.primary, fontSize: 38, fontFamily: font.bold, letterSpacing: 1.5, marginTop: 10, fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 13, fontFamily: font.bold, textTransform: 'capitalize' },
  rows: { marginTop: 14, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  k: { color: colors.muted, fontSize: 14 },
  v: { color: colors.text, fontSize: 14, fontFamily: font.semibold, flexShrink: 1, textAlign: 'right' },
});
