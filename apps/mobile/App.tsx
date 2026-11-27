import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import { LoginScreen } from './src/screens/LoginScreen';
import { TalkScreen } from './src/screens/TalkScreen';
import { RequestsScreen } from './src/screens/RequestsScreen';
import { useLiveSession } from './src/hooks/useLiveSession';
import { api } from './src/api';
import { strings } from './src/i18n';
import { colors } from './src/theme';
import type { Lang, Worker } from './src/types';

const TOKEN_KEY = 'kamsathi.token';
const WORKER_KEY = 'kamsathi.worker';

export default function App() {
  const [auth, setAuth] = useState<{ token: string; worker: Worker } | null | undefined>(undefined);

  useEffect(() => {
    (async () => {
      const [token, worker] = await Promise.all([SecureStore.getItemAsync(TOKEN_KEY), SecureStore.getItemAsync(WORKER_KEY)]);
      setAuth(token && worker ? { token, worker: JSON.parse(worker) } : null);
    })().catch(() => setAuth(null));
  }, []);

  const signIn = async (token: string, worker: Worker) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(WORKER_KEY, JSON.stringify(worker));
    setAuth({ token, worker });
  };
  const signOut = async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(WORKER_KEY);
    setAuth(null);
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {auth === undefined ? (
          <ActivityIndicator color={colors.accent} style={{ flex: 1 }} />
        ) : auth === null ? (
          <LoginScreen onSignedIn={signIn} />
        ) : (
          <Main token={auth.token} worker={auth.worker} onSignOut={signOut} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Main({ token, worker, onSignOut }: { token: string; worker: Worker; onSignOut: () => void }) {
  const initial: Lang = worker.preferred_language === 'en' ? 'en' : 'hi';
  const session = useLiveSession(token, initial);
  const [tab, setTab] = useState<'talk' | 'requests'>('talk');
  const [machine, setMachine] = useState<string>();
  const t = strings(session.language);

  useEffect(() => {
    api.context(token)
      .then((c) => setMachine(c.assigned_machines.map((m) => m.name).join(', ')))
      .catch((e) => { if (e.status === 401) onSignOut(); });
  }, [token, session.receipts.length, onSignOut]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, display: tab === 'talk' ? 'flex' : 'none' }}>
        <TalkScreen worker={worker} machine={machine} session={session} />
      </View>
      {tab === 'requests' && <RequestsScreen token={token} lang={session.language} refreshKey={session.receipts.length} />}
      <View style={styles.tabs}>
        {(['talk', 'requests'] as const).map((k) => (
          <Pressable key={k} onPress={() => setTab(k)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Text style={[styles.tabText, tab === k && { color: colors.accent }]}>
              {k === 'talk' ? t.talk : t.requests}{k === 'requests' && session.receipts.length ? ` · ${session.receipts.length}` : ''}
            </Text>
          </Pressable>
        ))}
        <Pressable onPress={async () => { await session.stop(); onSignOut(); }} style={styles.tab}>
          <Text style={[styles.tabText, { fontSize: 13 }]}>{t.logout}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabText: { color: colors.muted, fontWeight: '800', fontSize: 15 },
});
