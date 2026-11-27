import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { ChevronLeft, Hourglass, IdCard, KeyRound, Phone, UserRound } from 'lucide-react-native';
import { api, ApiError, type SignupOptions } from '../api';
import { OPS_URL } from '../config';
import { languageLabel } from '../i18n';
import { Button, Chip, Field, IconButton, Notice, ScreenBg } from '../components/ui';
import { colors, gradients, radius, space, type } from '../theme';
import { LinearGradient } from 'expo-linear-gradient';
import type { Lang } from '../types';

type Props = { onBack: () => void; onSignIn: (workerId?: string) => void };

const LANGS: Lang[] = ['hi', 'hinglish', 'en', 'mr'];

export function SignupScreen({ onBack, onSignIn }: Props) {
  const [opts, setOpts] = useState<SignupOptions | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [name, setName] = useState('');
  const [workerId, setWorkerId] = useState('');
  const [phone, setPhone] = useState('');
  const [site, setSite] = useState('');
  const [dept, setDept] = useState('');
  const [shift, setShift] = useState('');
  const [lang, setLang] = useState<Lang>('hi');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const idRef = useRef<TextInputInstance>(null);
  const phoneRef = useRef<TextInputInstance>(null);
  const pin2Ref = useRef<TextInputInstance>(null);

  const load = () => {
    setLoadErr(false);
    api.signupOptions().then((o) => {
      setOpts(o);
      if (o.sites.length === 1) setSite(o.sites[0]!.id);
    }).catch(() => setLoadErr(true));
  };
  useEffect(load, []);

  const errs = {
    name: name.trim().length < 2 ? 'Enter your full name' : null,
    workerId: !/^[A-Z0-9][A-Z0-9-]{2,15}$/.test(workerId.trim()) ? 'Use the ID on your company card, e.g. W-150' : null,
    phone: !/^\+?\d{10,13}$/.test(phone.replace(/[\s-]/g, '')) ? 'Enter a 10-digit mobile number' : null,
    site: !site ? 'Choose your plant' : null,
    dept: !dept ? 'Choose your department' : null,
    shift: !shift ? 'Choose your shift' : null,
    pin: !/^\d{4,6}$/.test(pin) ? 'PIN must be 4–6 digits' : null,
    pin2: pin2 !== pin ? 'PINs do not match' : null,
  };
  const valid = Object.values(errs).every((e) => !e);
  const show = (k: keyof typeof errs) => (touched ? errs[k] : null);

  const submit = async () => {
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.signup({
        worker_id: workerId.trim(), name: name.trim(), phone: phone.replace(/[\s-]/g, ''), department: dept,
        site_id: site, shift_id: shift, preferred_language: lang, pin,
      });
      setDone(r.worker_id);
    } catch (e) {
      setError(e instanceof ApiError && e.status ? e.message : `Cannot reach server at ${OPS_URL}`);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <ScreenBg style={styles.doneWrap}>
        <LinearGradient colors={gradients.geminiSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.doneIcon}>
          <Hourglass size={40} color={colors.primary} strokeWidth={1.6} />
        </LinearGradient>
        <Text style={styles.doneTitle}>Request sent!</Text>
        <Text style={styles.doneBody}>
          Your supervisor will approve your account ({done}) shortly. You can sign in after that with your Worker ID and PIN.
        </Text>
        <Text style={styles.doneHi}>सुपरवाइज़र की मंज़ूरी के बाद आप साइन इन कर पाएंगे।</Text>
        <Button label="Go to sign in" onPress={() => onSignIn(done)} style={{ alignSelf: 'stretch', marginTop: space(10) }} />
      </ScreenBg>
    );
  }

  return (
    <ScreenBg>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <IconButton icon={ChevronLeft} label="Back" onPress={onBack} size={44} />
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.sub}>Your supervisor approves new accounts.{'\n'}नया अकाउंट सुपरवाइज़र मंज़ूर करेंगे।</Text>

          <View style={styles.form}>
            <Field label="Full name" icon={UserRound} value={name} onChangeText={setName} placeholder="e.g. Kavita Rao"
              autoCapitalize="words" returnKeyType="next" onSubmitEditing={() => idRef.current?.focus()} error={show('name')} />
            <Field ref={idRef} label="Worker ID" icon={IdCard} value={workerId} onChangeText={(v) => setWorkerId(v.toUpperCase())}
              placeholder="From your company ID card" autoCapitalize="characters" autoCorrect={false} returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()} error={show('workerId')} />
            <Field ref={phoneRef} label="Mobile number" icon={Phone} value={phone} onChangeText={setPhone} placeholder="10-digit number"
              keyboardType="phone-pad" maxLength={15} error={show('phone')} />

            {!opts && !loadErr && <ActivityIndicator color={colors.primary} style={{ marginVertical: space(4) }} />}
            {loadErr && (
              <Pressable onPress={load}><Notice tone="error" text={`Cannot reach server at ${OPS_URL} · tap to retry`} /></Pressable>
            )}
            {opts && (
              <>
                {opts.sites.length > 1 && (
                  <Group label="Plant" error={show('site')}>
                    {opts.sites.map((s) => <Chip key={s.id} label={`${s.name}, ${s.city}`} selected={site === s.id} onPress={() => setSite(s.id)} />)}
                  </Group>
                )}
                <Group label="Department" error={show('dept')}>
                  {opts.departments.map((d) => <Chip key={d} label={d} selected={dept === d} onPress={() => setDept(d)} />)}
                </Group>
                <Group label="Shift" error={show('shift')}>
                  {opts.shifts.map((s) => <Chip key={s.id} label={`${s.name} · ${s.starts_at}–${s.ends_at}`} selected={shift === s.id} onPress={() => setShift(s.id)} />)}
                </Group>
              </>
            )}
            <Group label="Language I speak">
              {LANGS.map((l) => <Chip key={l} label={languageLabel[l]} selected={lang === l} onPress={() => setLang(l)} />)}
            </Group>

            <Field label="Create PIN" icon={KeyRound} value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} placeholder="4–6 digits"
              keyboardType="number-pad" maxLength={6} secureToggle returnKeyType="next" onSubmitEditing={() => pin2Ref.current?.focus()} error={show('pin')} />
            <Field ref={pin2Ref} label="Confirm PIN" icon={KeyRound} value={pin2} onChangeText={(v) => setPin2(v.replace(/\D/g, ''))} placeholder="Type it again"
              keyboardType="number-pad" maxLength={6} secureToggle returnKeyType="go" onSubmitEditing={submit} error={show('pin2')} />

            {error && <Notice tone="error" text={error} />}
            <Button label="Create account" onPress={submit} busy={busy} disabled={!opts} style={{ marginTop: space(2) }} />
          </View>

          <Pressable onPress={() => onSignIn()} style={styles.switch} accessibilityRole="button">
            <Text style={styles.switchText}>Already registered? <Text style={styles.link}>Sign in</Text></Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBg>
  );
}

function Group({ label, error, children }: { label: string; error?: string | null; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.groupLabel}>{label}</Text>
      <View style={styles.chips}>{children}</View>
      {!!error && <Text style={styles.groupErr}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space(6), paddingTop: space(3), paddingBottom: space(10) },
  title: { ...type.title, color: colors.text, marginTop: space(6) },
  sub: { ...type.body, color: colors.muted, marginTop: space(2) },
  form: { gap: space(5), marginTop: space(8) },
  groupLabel: { ...type.label, color: colors.textSoft },
  groupErr: { ...type.caption, color: colors.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switch: { marginTop: space(8), alignItems: 'center' },
  switchText: { ...type.body, color: colors.textSoft },
  link: { color: colors.primary, fontWeight: '600' },
  doneWrap: { alignItems: 'center', justifyContent: 'center', padding: space(8) },
  doneIcon: { width: 96, height: 96, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { ...type.title, color: colors.text, marginTop: space(6) },
  doneBody: { ...type.body, color: colors.textSoft, textAlign: 'center', marginTop: space(3) },
  doneHi: { ...type.label, color: colors.primary, textAlign: 'center', marginTop: space(3) },
});
