import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { ChevronLeft, Hourglass, IdCard, KeyRound, Phone, UserRound, Mail } from 'lucide-react-native';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, authErrorText } from '../firebase';
import { GoogleOneTapSignIn } from 'react-native-nitro-google-signin';
import { api, ApiError, type SignupOptions } from '../api';
import { OPS_URL } from '../config';
import { LANGUAGES, languageLabel } from '../i18n';
import { Button, Chip, Field, IconButton, Notice, ScreenBg } from '../components/ui';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { colors, gradients, radius, space, type, font } from '../theme';
import { LinearGradient } from 'expo-linear-gradient';
import type { Lang } from '../types';

type Props = { onBack: () => void; onSignIn: (workerId?: string) => void; initialEmail?: string; initialLanguage?: Lang };

const LANGS: Lang[] = LANGUAGES.map((language) => language.code);

export function SignupScreen({ onBack, onSignIn, initialEmail = '', initialLanguage = 'hi' }: Props) {
  const [opts, setOpts] = useState<SignupOptions | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [name, setName] = useState('');
  const [workerId, setWorkerId] = useState('');
  const [phone, setPhone] = useState('');
  const [site, setSite] = useState('');
  const [supervisor, setSupervisor] = useState('');
  const [dept, setDept] = useState('');
  const [shift, setShift] = useState('');
  const [lang, setLang] = useState<Lang>(initialLanguage);
  const [spokenLanguages, setSpokenLanguages] = useState<Lang[]>([initialLanguage]);
  const [avatar, setAvatar] = useState<'male' | 'female' | null>(null);
  const [email, setEmail] = useState(initialEmail);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const existingAuthUser = auth.currentUser;
  const usingExistingAccount = !!existingAuthUser?.email && existingAuthUser.email.toLowerCase() === email.trim().toLowerCase();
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
      if (o.sites.length === 1) {
        setSite(o.sites[0]!.id);
        if (o.sites[0]!.supervisors.length === 1) setSupervisor(o.sites[0]!.supervisors[0]!.id);
      }
    }).catch(() => setLoadErr(true));
  };
  useEffect(load, []);

  const errs = {
    name: name.trim().length < 2 ? 'Enter your full name' : null,
    workerId: !/^[A-Z0-9][A-Z0-9-]{2,15}$/.test(workerId.trim()) ? 'Use the ID on your company card, e.g. W-150' : null,
    phone: !/^\+?\d{10,13}$/.test(phone.replace(/[\s-]/g, '')) ? 'Enter a 10-digit mobile number' : null,
    site: !site ? 'Choose your plant' : null,
    supervisor: (opts?.sites.find((s) => s.id === site)?.supervisors.length ?? 0) > 1 && !supervisor ? 'Choose your supervisor' : null,
    dept: !dept ? 'Choose your department' : null,
    shift: !shift ? 'Choose your shift' : null,
    spokenLanguages: spokenLanguages.length ? null : 'Choose at least one language',
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Enter a valid email address' : null,
    pin: usingExistingAccount || pin.length >= 8 ? null : 'Password must be at least 8 characters',
    pin2: usingExistingAccount || pin2 === pin ? null : 'Passwords do not match',
  };
  const valid = Object.values(errs).every((e) => !e);
  const show = (k: keyof typeof errs) => (touched ? errs[k] : null);
  const toggleSpokenLanguage = (language: Lang) => {
    if (spokenLanguages.includes(language)) {
      if (spokenLanguages.length === 1) return;
      setSpokenLanguages(spokenLanguages.filter((item) => item !== language));
      if (lang === language) setLang(spokenLanguages.find((item) => item !== language)!);
      return;
    }
    setSpokenLanguages([...spokenLanguages, language]);
  };

  const submit = async () => {
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      // 1. Create the Firebase account, 2. register the KamSathi profile (pending supervisor approval).
      const existing = auth.currentUser;
      const user = existing?.email?.toLowerCase() === email.trim().toLowerCase()
        ? existing : (await createUserWithEmailAndPassword(auth, email.trim(), pin)).user;
      const r = await api.signup({
        worker_id: workerId.trim(), name: name.trim(), phone: phone.replace(/[\s-]/g, ''), department: dept,
        site_id: site, supervisor_id: supervisor || undefined, shift_id: shift, preferred_language: lang, spoken_languages: spokenLanguages, avatar,
      }, await user.getIdToken());
      await GoogleOneTapSignIn.signOut().catch(() => {});
      await signOut(auth); // cannot use the app until approved
      setDone(r.worker_id);
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(code?.startsWith('auth/') ? authErrorText(code) : e instanceof ApiError && e.status ? e.message : `Cannot reach server at ${OPS_URL}`);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <ScreenBg underStatusBar style={styles.doneWrap}>
        <LinearGradient colors={gradients.geminiSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.doneIcon}>
          <Hourglass size={40} color={colors.primary} strokeWidth={1.6} />
        </LinearGradient>
        <Text style={styles.doneTitle}>Request sent!</Text>
        <Text style={styles.doneBody}>
          Your supervisor will approve your account ({done}) shortly. Sign in after approval with the same method you used here.
        </Text>
        <Text style={styles.doneHi}>सुपरवाइज़र की मंज़ूरी के बाद आप साइन इन कर पाएंगे।</Text>
        <Button label="Go to sign in" onPress={() => onSignIn(done)} style={{ alignSelf: 'stretch', marginTop: space(10) }} />
      </ScreenBg>
    );
  }

  return (
    <ScreenBg underStatusBar>
      <VideoBackdrop />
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
                {opts.sites.length > 0 && (
                  <Group label="Company / plant" error={show('site')}>
                    {opts.sites.map((s) => <Chip key={s.id} label={`${s.company_name} · ${s.name}, ${s.city}`} selected={site === s.id} onPress={() => {
                      setSite(s.id); setSupervisor(s.supervisors.length === 1 ? s.supervisors[0]!.id : '');
                    }} />)}
                  </Group>
                )}
                {(opts.sites.find((s) => s.id === site)?.supervisors.length ?? 0) > 1 && (
                  <Group label="Supervisor who will review your request" error={show('supervisor')}>
                    {opts.sites.find((s) => s.id === site)!.supervisors.map((s) => <Chip key={s.id} label={s.name} selected={supervisor === s.id} onPress={() => setSupervisor(s.id)} />)}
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
            {/* Sets the profile picture; optional, initials are shown otherwise. */}
            <Group label="I am">
              <Chip label="Male" selected={avatar === 'male'} onPress={() => setAvatar(avatar === 'male' ? null : 'male')} />
              <Chip label="Female" selected={avatar === 'female'} onPress={() => setAvatar(avatar === 'female' ? null : 'female')} />
            </Group>
            <Group label="Languages I speak · select all that apply" error={show('spokenLanguages')}>
              {LANGS.map((l) => <Chip key={l} label={languageLabel[l]} selected={spokenLanguages.includes(l)} onPress={() => toggleSpokenLanguage(l)} />)}
            </Group>
            <Text style={styles.languageHint}>KamSathi will start in {languageLabel[lang]} on this phone.</Text>

            <Field label="Email" icon={Mail} value={email} onChangeText={setEmail} placeholder="you@company.com"
              keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" returnKeyType="next" error={show('email')} />
            {!usingExistingAccount && <>
              <Field label="Create password" icon={KeyRound} value={pin} onChangeText={setPin} placeholder="At least 8 characters"
                autoCapitalize="none" autoCorrect={false} secureToggle returnKeyType="next" onSubmitEditing={() => pin2Ref.current?.focus()} error={show('pin')} />
              <Field ref={pin2Ref} label="Confirm password" icon={KeyRound} value={pin2} onChangeText={setPin2} placeholder="Type it again"
                autoCapitalize="none" autoCorrect={false} secureToggle returnKeyType="go" onSubmitEditing={submit} error={show('pin2')} />
            </>}

            {error && <Notice tone="error" text={error} />}
            <Button label={usingExistingAccount ? 'Request account approval' : 'Create account'} onPress={submit} busy={busy} disabled={!opts} style={{ marginTop: space(2) }} />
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
  languageHint: { ...type.caption, color: colors.muted, marginTop: -space(3) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switch: { marginTop: space(8), alignItems: 'center' },
  switchText: { ...type.body, color: colors.textSoft },
  link: { color: colors.primary, fontFamily: font.semibold },
  doneWrap: { alignItems: 'center', justifyContent: 'center', padding: space(8) },
  doneIcon: { width: 96, height: 96, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { ...type.title, color: colors.text, marginTop: space(6) },
  doneBody: { ...type.body, color: colors.textSoft, textAlign: 'center', marginTop: space(3) },
  doneHi: { ...type.label, color: colors.primary, textAlign: 'center', marginTop: space(3) },
});
