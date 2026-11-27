import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api, ApiError, type DemoProfile } from '../api';
import { OPS_URL } from '../config';
import { colors, radius } from '../theme';
import type { Worker } from '../types';

type Props = { onSignedIn: (token: string, worker: Worker) => void };

export function LoginScreen({ onSignedIn }: Props) {
  const [profiles, setProfiles] = useState<DemoProfile[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError(null);
    api.demoProfiles()
      .then((p) => setProfiles(p.filter((x) => x.role === 'operator').concat(p.filter((x) => x.role !== 'operator'))))
      .catch(() => setError(`Cannot reach server at ${OPS_URL}`));
  };
  useEffect(load, []);

  const submit = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.login(selected, pin);
      onSignedIn(r.token, r.worker);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 401 ? 'गलत पिन / Wrong PIN' : 'Server not reachable');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Text style={styles.brand}>KamSathi</Text>
      <Text style={styles.tag}>आपकी आवाज़, आपका काम · Your voice at work</Text>

      <Text style={styles.section}>अपनी प्रोफ़ाइल चुनें · Choose profile</Text>
      {!profiles && !error && <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />}
      {profiles?.map((p) => (
        <Pressable key={p.id} onPress={() => { setSelected(p.id); setPin(''); }}
          style={[styles.profile, selected === p.id && styles.profileOn]} accessibilityRole="radio" accessibilityState={{ selected: selected === p.id }}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{p.name.split(' ').map((n) => n[0]).join('')}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{p.name}</Text>
            <Text style={styles.meta}>{p.id} · {p.role} · {p.department}</Text>
          </View>
        </Pressable>
      ))}

      {selected && (
        <View style={{ marginTop: 18 }}>
          <Text style={styles.section}>पिन · PIN</Text>
          <TextInput value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={6}
            style={styles.pin} placeholder="पिन डालें · Enter PIN" placeholderTextColor={colors.muted}
            onSubmitEditing={() => { if (pin) submit(); }} autoFocus />
          <Pressable style={[styles.btn, (!pin || busy) && { opacity: 0.5 }]} onPress={submit} disabled={!pin || busy}>
            {busy ? <ActivityIndicator color={colors.accentInk} /> : <Text style={styles.btnText}>साइन इन · Sign in</Text>}
          </Pressable>
        </View>
      )}

      {error && (
        <Pressable onPress={load} style={styles.error}><Text style={styles.errorText}>{error} · tap to retry</Text></Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 24, paddingTop: 48 },
  brand: { color: colors.accent, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  tag: { color: colors.muted, fontSize: 15, marginTop: 4, marginBottom: 28 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: radius.md, padding: 14, marginBottom: 10, borderWidth: 2, borderColor: 'transparent' },
  profileOn: { borderColor: colors.accent },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surfaceHi, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.accent, fontWeight: '800', fontSize: 16 },
  name: { color: colors.text, fontSize: 17, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 13, marginTop: 2, textTransform: 'capitalize' },
  pin: { backgroundColor: colors.surface, color: colors.text, fontSize: 28, letterSpacing: 12, borderRadius: radius.md, padding: 16, textAlign: 'center' },
  btn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: 18, alignItems: 'center', marginTop: 14 },
  btnText: { color: colors.accentInk, fontWeight: '800', fontSize: 18 },
  error: { marginTop: 20, padding: 14, borderRadius: radius.sm, backgroundColor: colors.dangerBg },
  errorText: { color: colors.danger, fontWeight: '600', textAlign: 'center' },
});
