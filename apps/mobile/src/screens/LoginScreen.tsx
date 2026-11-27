import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { ChevronLeft, IdCard, KeyRound } from 'lucide-react-native';
import { api, ApiError, type DemoProfile } from '../api';
import { OPS_URL } from '../config';
import { Logo } from '../components/brand/Logo';
import { Button, Chip, Field, IconButton, Notice, ScreenBg } from '../components/ui';
import { colors, space, type } from '../theme';
import type { Worker } from '../types';

type Props = { onSignedIn: (token: string, worker: Worker) => void; onSignUp: () => void; onBack: () => void; initialId?: string };

export function LoginScreen({ onSignedIn, onSignUp, onBack, initialId = '' }: Props) {
  const [id, setId] = useState(initialId);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<DemoProfile[]>([]);
  const pinRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    api.demoProfiles().then((p) => setDemo(p.filter((x) => x.role === 'operator'))).catch(() => {});
  }, []);

  const submit = async () => {
    if (!id.trim() || !pin) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.login(id.trim(), pin);
      onSignedIn(r.token, r.worker);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : '';
      setError(
        code === 'pending_approval' ? { tone: 'info', text: 'Your account is waiting for supervisor approval. आपके सुपरवाइज़र की मंज़ूरी बाकी है।' }
          : code === 'signup_rejected' ? { tone: 'error', text: 'Your signup was not approved. Please talk to your supervisor.' }
            : e instanceof ApiError && e.status === 401 ? { tone: 'error', text: 'Wrong Worker ID or PIN · गलत ID या पिन' }
              : { tone: 'error', text: `Cannot reach server at ${OPS_URL}` },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenBg>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <IconButton icon={ChevronLeft} label="Back" onPress={onBack} size={44} />
          <View style={styles.head}>
            <Logo size={72} blink />
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.sub}>Sign in with your Worker ID and PIN{'\n'}अपनी वर्कर ID और पिन डालें</Text>
          </View>

          <View style={{ gap: space(4) }}>
            <Field label="Worker ID" icon={IdCard} value={id} onChangeText={(v) => setId(v.toUpperCase())} placeholder="e.g. W-101"
              autoCapitalize="characters" autoCorrect={false} returnKeyType="next" onSubmitEditing={() => pinRef.current?.focus()} />
            <Field ref={pinRef} label="PIN" icon={KeyRound} value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} placeholder="4–6 digits"
              keyboardType="number-pad" maxLength={6} secureToggle returnKeyType="go" onSubmitEditing={submit} />
            {error && <Notice tone={error.tone} text={error.text} />}
            <Button label="Sign in" onPress={submit} busy={busy} disabled={!id.trim() || pin.length < 4} style={{ marginTop: space(2) }} />
          </View>

          {demo.length > 0 && (
            <View style={styles.demo}>
              <Text style={styles.demoLabel}>Demo workers · tap to fill ID</Text>
              <View style={styles.chips}>
                {demo.map((p) => (
                  <Chip key={p.id} label={`${p.name.split(' ')[0]} · ${p.id}`} selected={id === p.id} onPress={() => { setId(p.id); pinRef.current?.focus(); }} />
                ))}
              </View>
            </View>
          )}

          <Pressable onPress={onSignUp} style={styles.switch} accessibilityRole="button">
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
  demo: { marginTop: space(8), gap: space(3) },
  demoLabel: { ...type.caption, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switch: { marginTop: 'auto', paddingTop: space(8), alignItems: 'center' },
  switchText: { ...type.body, color: colors.textSoft },
  link: { color: colors.primary, fontWeight: '600' },
});
