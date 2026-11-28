import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { MessageSquareText, Mic, Phone, Siren } from 'lucide-react-native';
import { api, type CompanyProfile, type Complaint, type MyHr } from '../api';
import { art } from '../assets';
import { strings } from '../i18n';
import { Button, Notice } from '../components/ui';
import { Empty, Group, Line, Panel, Stats, StatusRow } from '../components/Panel';
import { colors, space, type, font } from '../theme';
import type { Lang } from '../types';

type Common = { token: string; lang: Lang; onBack: () => void; onAsk: (text: string) => void };

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const date = (iso: string) => new Date(`${iso.length === 10 ? `${iso}T00:00:00` : iso}`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const monthName = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const run = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try { setData(await load()); setError(false); } catch { setError(true); } finally { setRefreshing(false); }
  }, [load]);
  useEffect(() => { run(); }, [run]);
  return { data, error, refreshing, refresh: () => run(true) };
}

/** Leave balance, latest payslip, attendance, HR requests and holidays. Actions go to KamSathi. */
export function HrPanel({ token, lang, onBack, onAsk }: Common) {
  const t = strings(lang);
  const load = useCallback(() => api.myHr(token), [token]);
  const { data: hr, error, refreshing, refresh } = useLoad<MyHr>(load);
  const p = hr?.latest_payslip;
  const ded = p ? Object.values(p.deductions).reduce((a, b) => a + b, 0) : 0;
  const a = hr?.attendance_this_month;
  return (
    <Panel title={t.hrLeave} onBack={onBack} backLabel={t.back} refreshing={refreshing} onRefresh={refresh} art={art.mascotWave}
      footer={<>
        <Button label={t.applyLeave} icon={Mic} onPress={() => onAsk(t.askLeave)} />
        <Button label={t.otherHr} variant="secondary" onPress={() => onAsk(t.askHr)} />
      </>}>
      {error && <View style={{ marginTop: space(4) }}><Notice tone="error" text={t.offline} /></View>}
      {!hr && !error && <Empty text={t.loading} />}
      {hr?.leave_balance && (
        <Group title={t.leaveBalance}>
          <Stats items={[
            { label: `${t.casual} · ${t.days}`, value: hr.leave_balance.casual },
            { label: `${t.sick} · ${t.days}`, value: hr.leave_balance.sick },
            { label: `${t.earned} · ${t.days}`, value: hr.leave_balance.earned },
          ]} />
        </Group>
      )}
      {p && (
        <Group title={`${t.payslip} · ${monthName(p.month)}`} right={<Text style={styles.link} onPress={() => onAsk(t.askSalary)} numberOfLines={1}>{t.sayIt}</Text>}>
          <Stats items={[{ label: t.gross, value: rupees(p.gross) }, { label: t.deductions, value: rupees(ded) }, { label: t.net, value: rupees(p.net), tone: colors.ok }]} />
          <Line label={`${t.paidOn} ${date(p.paid_on)}`} sub={Object.entries(p.deductions).filter(([, v]) => v > 0).map(([k, v]) => `${k.toUpperCase()} ${rupees(v)}`).join(' · ')} last />
        </Group>
      )}
      {a && (
        <Group title={t.attendance}>
          <Stats items={[{ label: t.present, value: a.present }, { label: t.absent, value: a.absent, tone: a.absent ? colors.warn : undefined },
            { label: t.late, value: a.late }, { label: `${t.overtime} h`, value: a.overtime_hours }]} />
        </Group>
      )}
      {hr && (
        <Group title={t.myHrRequests}>
          {hr.recent_requests.length === 0 && <Empty text={t.noHrRequests} />}
          {hr.recent_requests.map((r, i) => (
            <StatusRow key={r.id} id={r.id} title={r.type === 'leave' && r.from_date ? `${r.type_label} · ${date(r.from_date)}${r.to_date && r.to_date !== r.from_date ? ` – ${date(r.to_date)}` : ''}` : r.type_label}
              sub={r.decision_note ?? r.details} status={r.status} last={i === hr.recent_requests.length - 1} />
          ))}
        </Group>
      )}
      {!!hr?.upcoming_holidays.length && (
        <Group title={t.holidays}>
          {hr.upcoming_holidays.map((h, i) => <Line key={h.date} label={h.name} sub={date(h.date)} last={i === hr.upcoming_holidays.length - 1} />)}
        </Group>
      )}
      {!!hr?.hr_contact && <Group title={t.hrContact}><Line label={hr.hr_contact} last /></Group>}
    </Panel>
  );
}

export function ComplaintsPanel({ token, lang, onBack, onAsk }: Common) {
  const t = strings(lang);
  const load = useCallback(() => api.complaints(token), [token]);
  const { data, error, refreshing, refresh } = useLoad<Complaint[]>(load);
  return (
    <Panel title={t.complaints} onBack={onBack} backLabel={t.back} refreshing={refreshing} onRefresh={refresh} art={data?.length ? art.mascotMic : art.mascotEmpty} video
      footer={<>
        <Button label={t.raiseComplaint} icon={Mic} onPress={() => onAsk(t.askComplaint)} />
        <Button label={t.raiseAnon} variant="secondary" onPress={() => onAsk(t.askComplaintAnon)} />
      </>}>
      <Text style={styles.lead}>{t.complaintsSub}</Text>
      {error && <Notice tone="error" text={t.offline} />}
      <Group title={t.myComplaints}>
        {!data && !error && <Empty text={t.loading} />}
        {data?.length === 0 && <Empty text={t.noComplaints} />}
        {data?.map((c, i) => (
          <StatusRow key={c.id} id={c.id} title={`${c.category_label}${c.anonymous ? ` · ${t.anonymous}` : ''}`}
            sub={c.resolution ?? c.details} status={c.status} last={i === data.length - 1} />
        ))}
      </Group>
    </Panel>
  );
}

export function CompanyPanel({ token, lang, onBack, onAsk }: Common) {
  const t = strings(lang);
  const load = useCallback(() => api.companyProfile(token), [token]);
  const { data, error, refreshing, refresh } = useLoad<CompanyProfile>(load);
  const p = data?.profile ?? {};
  const rows = ([
    [t.emergencyNumbers, p.emergency_numbers], [t.hrContact, p.hr_contact], [t.canteen, p.canteen], [t.transport, p.transport],
    [t.medical, p.medical], [t.payDay, p.pay_day], [t.address, p.address],
  ] as const).filter(([, v]) => !!v);
  return (
    <Panel title={data?.company?.name ?? t.companyInfo} onBack={onBack} backLabel={t.back} refreshing={refreshing} onRefresh={refresh}
      footer={<Button label={t.askCompany} icon={MessageSquareText} onPress={() => onAsk(t.askCompanyPrompt)} />}>
      {error && <View style={{ marginTop: space(4) }}><Notice tone="error" text={t.offline} /></View>}
      {!data && !error && <Empty text={t.loading} />}
      {!!p.about && <Text style={styles.lead}>{p.about}</Text>}
      {rows.length > 0 && <Group>{rows.map(([k, v], i) => <Line key={k} label={k} sub={v} last={i === rows.length - 1} />)}</Group>}
      {!!p.holidays?.length && (
        <Group title={t.holidays}>{p.holidays.map((h, i) => <Line key={h.date} label={h.name} sub={date(h.date)} last={i === p.holidays!.length - 1} />)}</Group>
      )}
    </Panel>
  );
}

/** SOS: safety steps first, then one tap to alert the supervisor or call the plant emergency line. */
export function SosPanel({ token, lang, onBack, onAsk }: Common) {
  const t = strings(lang);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const alert = async () => {
    setState('sending');
    try { await api.sos(token, 'SOS from the KamSathi app: worker needs help now'); setState('sent'); } catch { setState('error'); }
  };
  return (
    <Panel title={t.sosTitle} onBack={onBack} backLabel={t.back} video
      footer={<>
        <Button label={state === 'sent' ? t.sosAlerted : t.sosAlert} variant="sos" icon={Siren} busy={state === 'sending'} disabled={state === 'sent'} onPress={alert} />
        <Button label={`${t.sosCall} · 2222`} variant="secondary" icon={Phone} onPress={() => Linking.openURL('tel:2222').catch(() => {})} />
        <Button label={t.sosTalk} variant="ghost" icon={Mic} onPress={() => onAsk(t.sosTitle)} />
      </>}>
      <Text style={styles.lead}>{t.sosSub}</Text>
      <Group>
        <Line label={`1. ${t.sosStep1}`} />
        <Line label={`2. ${t.sosStep2}`} last />
      </Group>
      <View style={styles.bigNumber} accessible accessibilityLabel={`${t.sosCall} 2222`}>
        <Text style={styles.bigDigits}>2222</Text>
        <Text style={styles.bigLabel}>{t.sosCall}</Text>
        <Text style={styles.bigSub}>108 · 101</Text>
      </View>
      {state === 'sent' && <View style={{ marginTop: space(4) }}><Notice tone="ok" text={t.sosAlerted} /></View>}
      {state === 'error' && <View style={{ marginTop: space(4) }}><Notice tone="error" text={t.offline} /></View>}
    </Panel>
  );
}

const styles = StyleSheet.create({
  lead: { ...type.body, color: colors.textSoft, marginTop: space(4) },
  link: { ...type.label, color: colors.primary, fontFamily: font.medium },
  bigNumber: { alignItems: 'center', marginTop: space(10) },
  bigDigits: { fontFamily: font.semibold, fontSize: 64, lineHeight: 74, letterSpacing: 4, color: colors.danger },
  bigLabel: { ...type.body, color: colors.textSoft, marginTop: space(1), textAlign: 'center', alignSelf: 'stretch' },
  bigSub: { ...type.label, color: colors.muted, marginTop: space(1) },
});
