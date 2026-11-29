import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { ChevronLeft, KeyRound, Mail } from 'lucide-react-native';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, authErrorText } from '../firebase';
import { signInWithGoogle } from '../google-auth';
import { api } from '../api';
import { OPS_URL } from '../config';
import { Logo } from '../components/brand/Logo';
import { Button, Field, IconButton, Notice, ScreenBg } from '../components/ui';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { colors, space, type, font } from '../theme';
import type { Worker } from '../types';

type Props = { onSignedIn: (token: string, worker: Worker) => void; onSignUp: (email?: string) => void; onBack: () => void; initialId?: string };

export function LoginScreen({ onSignedIn, onSignUp, onBack, initialId = '' }: Props) {
  const [email, setEmail] = useState(initialId.includes('@') ? initialId : '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const pwRef = useRef<TextInputInstance>(null);

  const submit = async (e = email, pw = password) => {
    if (!e.trim() || !pw) return;
    setBusy(true);
    setError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, e.trim(), pw);
      const token = await cred.user.getIdToken();
      const r = await api.session(token);
      onSignedIn(token, r.worker);
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (code.startsWith('auth/')) { setError({ tone: 'error', text: authErrorText(code) }); return; }
      if (code === 'not_registered') { onSignUp(auth.currentUser?.email ?? e.trim()); return; }
      await signOut(auth).catch(() => {});
      setError(
        code === 'pending_approval' ? { tone: 'info', text: 'Your account is waiting for supervisor approval. आपके सुपरवाइज़र की मंज़ूरी बाकी है।' }
          : code === 'signup_rejected' ? { tone: 'error', text: 'Your signup was not approved. Please talk to your supervisor.' }
            : { tone: 'error', text: `Cannot reach server at ${OPS_URL}` },
      );
    } finally {
      setBusy(false);
    }
  };

  const submitGoogle = async () => {
    setGoogleBusy(true);
    setError(null);
    try {
      const cred = await signInWithGoogle();
      if (!cred) return; // The user cancelled the native chooser.
      const token = await cred.user.getIdToken();
      const r = await api.session(token);
      onSignedIn(token, r.worker);
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (code === 'not_registered') {
        onSignUp(auth.currentUser?.email ?? undefined);
        return;
      }
      if (code.startsWith('auth/')) setError({ tone: 'error', text: authErrorText(code) });
      else if (code === 'google_not_configured') setError({ tone: 'info', text: 'Google sign-in needs its OAuth client ID in the app configuration.' });
      else if (code === 'SIGN_IN_CANCELLED' || code === '12501') return;
      else {
        await signOut(auth).catch(() => {});
        setError({ tone: 'error', text: code === 'pending_approval'
          ? 'Your account is waiting for supervisor approval. आपके सुपरवाइज़र की मंज़ूरी बाकी है।'
          : code === 'signup_rejected' ? 'Your signup was not approved. Please talk to your supervisor.'
            : `Cannot reach server at ${OPS_URL}` });
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <ScreenBg underStatusBar>
      <VideoBackdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <IconButton icon={ChevronLeft} label="Back" onPress={onBack} size={44} />
          <View style={styles.head}>
            <Logo size={72} blink />
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.sub}>Sign in with your email and password{'\n'}अपने ईमेल और पासवर्ड से साइन इन करें</Text>
          </View>

          <View style={{ gap: space(4) }}>
            <Field label="Email" icon={Mail} value={email} onChangeText={setEmail} placeholder="you@company.com"
              keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
              returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()} />
            <Field ref={pwRef} label="Password" icon={KeyRound} value={password} onChangeText={setPassword} placeholder="Your password"
              autoCapitalize="none" autoCorrect={false} secureToggle returnKeyType="go" onSubmitEditing={() => submit()} />
            {error && <Notice tone={error.tone} text={error.text} />}
            <Button label="Sign in" onPress={() => submit()} busy={busy} disabled={!email.trim() || !password} style={{ marginTop: space(2) }} />
            <Text style={styles.or}>or</Text>
            <Pressable onPress={() => { void submitGoogle(); }} disabled={busy || googleBusy}
              accessibilityRole="button" accessibilityLabel="Continue with Google"
              style={({ pressed }) => [styles.googleButton, pressed && styles.googleButtonPressed, (busy || googleBusy) && styles.googleButtonDisabled]}>
              <Text style={styles.googleG}>G</Text><Text style={styles.googleLabel}>{googleBusy ? 'Opening Google…' : 'Continue with Google'}</Text>
            </Pressable>
          </View>

          <Pressable onPress={() => onSignUp()} style={styles.switch} accessibilityRole="button">
            <Text style={styles.switchText}>New to KamSathi? <Text style={styles.link}>Create account</Text></Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space(6), paddingTop: space(3), flexGrow: 1 },
  head: { alignItems: 'center', marginTop: space(4), marginBottom: space(8) },
  title: { ...type.title, color: colors.text, marginTop: space(4) },
  sub: { ...type.body, color: colors.muted, textAlign: 'center', marginTop: space(2) },
  switch: { marginTop: 'auto', paddingTop: space(8), alignItems: 'center' },
  or: { ...type.caption, color: colors.muted, textAlign: 'center' },
  googleButton: { width: '100%', height: 48, borderWidth: 1, borderColor: '#DADCE0', borderRadius: 8, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  googleButtonPressed: { backgroundColor: '#F8F9FA' },
  googleButtonDisabled: { opacity: 0.6 },
  googleG: { fontFamily: font.bold, fontSize: 21, color: '#4285F4' },
  googleLabel: { fontFamily: font.medium, fontSize: 15, color: '#3C4043' },
  switchText: { ...type.body, color: colors.textSoft },
  link: { color: colors.primary, fontFamily: font.semibold },
});
