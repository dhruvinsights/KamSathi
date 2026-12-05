import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, BackHandler, Easing, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import * as SecureStore from 'expo-secure-store';
import { onIdTokenChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { auth as firebaseAuth } from './src/firebase';
import { GoogleOneTapSignIn } from 'react-native-nitro-google-signin';
import * as NativeSplash from 'expo-splash-screen';
import { SplashScreen } from './src/screens/SplashScreen';
import { LanguageScreen } from './src/screens/LanguageScreen';
import { TutorialScreen } from './src/screens/TutorialScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { SignupScreen } from './src/screens/SignupScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ComplaintsPanel, CompanyPanel, HrPanel, SosPanel } from './src/screens/WorkPanels';
import { SideMenu, type MenuItem } from './src/components/SideMenu';
import { strings } from './src/i18n';
import { CLOSING } from './src/i18n-langs';
import { Sathi } from './src/components/Sathi';
import { VoiceChatScreen } from './src/screens/VoiceChatScreen';
import { RequestsScreen } from './src/screens/RequestsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { useLiveSession } from './src/hooks/useLiveSession';
import { useWakeWord } from './src/hooks/useWakeWord';
import { api } from './src/api';
import { colors, gradients } from './src/theme';
import type { Lang, Ticket, Worker } from './src/types';

NativeSplash.preventAutoHideAsync().catch(() => {});

const WORKER_KEY = 'kamsathi.worker';
const ONBOARDED_KEY = 'kamsathi.onboarded';
const LANG_KEY = 'kamsathi.lang';
const TOURED_KEY = 'kamsathi.toured';

type Auth = { token: string; worker: Worker };
/** Stand-in profile for the tour before sign-up (the tour shows sample screens only). */
const GUEST = { id: 'guest', name: '' } as unknown as Worker;
type GuestRoute = 'language' | 'welcome' | 'tour' | 'login' | 'signup';

export default function App() {
  const [fontsReady] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold });
  const [auth, setAuth] = useState<Auth | null | undefined>(undefined);
  const [guest, setGuest] = useState<GuestRoute>('welcome');
  const [splash, setSplash] = useState(true);
  const [loginId, setLoginId] = useState<string>();
  const [lang, setLang] = useState<Lang | null>(null);

  useEffect(() => {
    NativeSplash.hideAsync().catch(() => {});
    (async () => {
      const [onboarded, saved] = await Promise.all([SecureStore.getItemAsync(ONBOARDED_KEY), SecureStore.getItemAsync(LANG_KEY)]);
      if (saved) setLang(saved as Lang);
      if (!onboarded) setGuest('language');
    })().catch(() => {});
    // Firebase keeps the session on the device and refreshes the ID token hourly; every refresh lands here.
    return onIdTokenChanged(firebaseAuth, async (user) => {
      if (!user) { setAuth(null); return; }
      try {
        const token = await user.getIdToken();
        const cached = await SecureStore.getItemAsync(WORKER_KEY);
        const worker: Worker = cached ? JSON.parse(cached) : (await api.session(token)).worker;
        setAuth({ token, worker });
        // Show the cached profile at once, then refresh it (avatar, language, role may have changed).
        if (cached) {
          api.session(token).then(({ worker: fresh }) => {
            setAuth((a) => (a ? { ...a, worker: fresh } : a));
            SecureStore.setItemAsync(WORKER_KEY, JSON.stringify(fresh)).catch(() => {});
          }).catch(() => {});
        }
      } catch {
        setAuth(null);
      }
    });
  }, []);

  const signIn = async (token: string, worker: Worker) => {
    await SecureStore.setItemAsync(WORKER_KEY, JSON.stringify(worker));
    setAuth({ token, worker });
  };
  const updateWorker = (w: Worker) => {
    setAuth((a) => (a ? { ...a, worker: w } : a));
    SecureStore.setItemAsync(WORKER_KEY, JSON.stringify(w)).catch(() => {});
  };
  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(WORKER_KEY);
    await GoogleOneTapSignIn.signOut().catch(() => {});
    await firebaseSignOut(firebaseAuth).catch(() => {});
    setGuest('welcome');
    setAuth(null);
  }, []);
  const chooseLanguage = (l: Lang) => {
    setLang(l);
    SecureStore.setItemAsync(LANG_KEY, l).catch(() => {});
    SecureStore.setItemAsync(ONBOARDED_KEY, '1').catch(() => {});
    setGuest('welcome');
  };

  // Android hardware back inside the guest flow.
  useEffect(() => {
    if (auth !== null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (guest === 'login' || guest === 'signup' || guest === 'tour') { setGuest('welcome'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [auth, guest]);

  let screen: ReactNode;
  let key: string;
  if (!fontsReady) {
    return null;
  } else if (splash) {
    key = 'splash';
    screen = <SplashScreen ready={auth !== undefined} onDone={() => setSplash(false)} />;
  } else if (auth) {
    key = 'main';
    screen = <Main token={auth.token} worker={auth.worker} deviceLang={lang} onLanguage={chooseLanguage} onSignOut={signOut} onWorker={updateWorker} />;
  } else {
    key = guest;
    screen = {
      language: <LanguageScreen initial={lang ?? 'hi'} onDone={chooseLanguage} />,
      // "Get started" teaches first: the spoken tour (with Skip), then the short sign-up form.
      welcome: <WelcomeScreen lang={lang ?? 'hi'} onSignUp={() => setGuest('tour')} onSignIn={() => setGuest('login')} onLanguage={() => setGuest('language')} />,
      tour: <TutorialScreen worker={GUEST} lang={lang ?? 'hi'} onDone={() => { SecureStore.setItemAsync(TOURED_KEY, '1').catch(() => {}); setGuest('signup'); }} />,
      login: <LoginScreen initialId={loginId} onSignedIn={signIn} onSignUp={(email) => { if (email) setLoginId(email); setGuest('signup'); }} onBack={() => setGuest('welcome')} />,
      signup: <SignupScreen initialEmail={loginId?.includes('@') ? loginId : ''} initialLanguage={lang ?? 'hi'} onBack={() => setGuest('welcome')} onSignIn={(id) => { setLoginId(id); setGuest('login'); }} />,
    }[guest];
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {/* Signed-out screens draw under the status bar and inset their own content (ScreenBg underStatusBar). */}
      <SafeAreaView style={styles.root} edges={!splash && !auth ? ['bottom'] : ['top', 'bottom']}>
        <Transition key={key}>{screen}</Transition>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

type Route = 'home' | 'voice' | 'requests' | 'profile' | 'language' | 'tour' | 'hr' | 'complaints' | 'company' | 'sos';

type MainProps = Auth & { deviceLang: Lang | null; onLanguage: (l: Lang) => void; onSignOut: () => void; onWorker: (w: Worker) => void };

function Main({ token, worker, deviceLang, onLanguage, onSignOut, onWorker }: MainProps) {
  const initial: Lang = deviceLang ?? worker.preferred_language ?? 'hi';
  const session = useLiveSession(token, initial);
  const [route, setRoute] = useState<Route>('home');
  const [menu, setMenu] = useState(false);

  // First sign-in on this device: KamSathi gives the voice tour before anything else.
  // Opened by voice ("Hey Google, open KamSathi" on Android, or the kamsathi://talk link from a Siri
  // Shortcut): go straight into a live conversation. A tap on the app icon opens the home screen.
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const listenNow = useCallback(() => {
    if (!sessionRef.current.active) sessionRef.current.start();
    setMenu(false);
    setRoute('voice');
  }, []);
  // "Hi KamSathi" on the Home screen starts a conversation hands-free.
  const wake = useWakeWord({ enabled: route === 'home' && !menu && !session.active, lang: session.language, onWake: listenNow });
  const isTalkLink = (url?: string | null) => !!url && /^kamsathi:\/\/talk\b/i.test(url);
  useEffect(() => {
    (async () => {
      const [toured, url] = await Promise.all([SecureStore.getItemAsync(TOURED_KEY), Linking.getInitialURL()]);
      if (!toured) setRoute('tour');
      else if (isTalkLink(url)) listenNow();
    })().catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => { if (isTalkLink(url)) listenNow(); });
    return () => sub.remove();
  }, [listenNow]);

  // "Bye KamSathi": the conversation ends by voice and KamSathi goes back to Home with a short goodbye.
  // The app stays open, so "Hi KamSathi" starts the next conversation straight away.
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!session.endedByVoice) return;
    setRoute('home');
    setClosing(true);
    const t = setTimeout(() => setClosing(false), 3200);
    return () => clearTimeout(t);
  }, [session.endedByVoice]);

  const finishTour = () => { SecureStore.setItemAsync(TOURED_KEY, '1').catch(() => {}); setRoute('home'); };
  const pickLanguage = (l: Lang) => { session.setLanguage(l); onLanguage(l); setRoute('home'); };
  const [ctx, setCtx] = useState<{ machine?: string; shift?: string; site?: string }>({});
  const [recent, setRecent] = useState<Ticket[]>([]);

  useEffect(() => {
    api.context(token)
      .then((c) => setCtx({ machine: c.assigned_machines.map((m) => m.name).join(', '), shift: c.shift?.name, site: c.site?.name }))
      .catch((e) => { if (e.status === 401) onSignOut(); });
  }, [token, session.receipts.length, onSignOut]);

  useEffect(() => {
    if (route !== 'home') return;
    api.tickets(token).then(setRecent).catch(() => {});
  }, [token, route, session.receipts.length]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menu) { setMenu(false); return true; }
      if (route === 'home') return false;
      setRoute('home');
      return true;
    });
    return () => sub.remove();
  }, [route, menu]);

  const home = () => setRoute('home');
  const signOut = async () => { setMenu(false); await session.stop(); onSignOut(); };
  // Panel buttons hand the request to KamSathi, so every feature works the same way: by voice or typing.
  const ask = (text: string) => { session.startWith(text); setRoute('voice'); };
  const pick = (item: MenuItem) => {
    setMenu(false);
    if (item === 'language' && session.active) return;
    setRoute(item);
  };
  const t = strings(session.language);
  const common = { token, lang: session.language, onBack: home, onAsk: ask };

  return (
    <View style={{ flex: 1 }}>
      <Transition key={route}>
        {route === 'home' && (
          <HomeScreen worker={worker} recent={recent} session={session} onVoice={() => setRoute('voice')} onRequests={() => setRoute('requests')}
            onMenu={() => setMenu(true)} onSos={() => setRoute('sos')} onLearn={() => setRoute('tour')} wakeListening={wake.listening} />
        )}
        {route === 'voice' && <VoiceChatScreen session={session} onBack={home} />}
        {route === 'requests' && <RequestsScreen token={token} lang={session.language} refreshKey={session.receipts.length} onBack={home} />}
        {route === 'hr' && <HrPanel {...common} />}
        {route === 'complaints' && <ComplaintsPanel {...common} />}
        {route === 'company' && <CompanyPanel {...common} />}
        {route === 'sos' && <SosPanel {...common} />}
        {route === 'profile' && (
          <ProfileScreen worker={worker} lang={session.language} machine={ctx.machine} shift={ctx.shift} site={ctx.site} onBack={home} onSignOut={signOut}
            onTeach={() => setRoute('tour')} onLanguage={() => setRoute('language')} />
        )}
        {route === 'language' && <LanguageScreen initial={session.language} onDone={pickLanguage} />}
        {route === 'tour' && <TutorialScreen token={token} worker={worker} lang={session.language} onDone={finishTour} />}
      </Transition>
      {closing && (
        <View style={styles.closing} accessibilityLiveRegion="polite" pointerEvents="none">
          <Sathi size={64} compact mood="happy" />
          <Text style={styles.closingText}>{CLOSING[session.language] ?? CLOSING.en}</Text>
        </View>
      )}
      <SideMenu open={menu} onClose={() => setMenu(false)} onPick={pick} onSignOut={signOut} worker={worker} t={t}
        active={(['home', 'voice', 'requests', 'hr', 'complaints', 'company', 'sos', 'language', 'tour', 'profile'] as const).includes(route as MenuItem) ? route as MenuItem : 'home'} />
    </View>
  );
}

/** Fade + slight rise whenever a screen mounts. */
function Transition({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v]);
  return (
    <Animated.View style={{ flex: 1, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: gradients.screen[0] ?? colors.bg },
  closing: { position: 'absolute', left: 16, right: 16, bottom: 110, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingRight: 18,
    borderRadius: 24, backgroundColor: '#FFFFFF', shadowColor: '#343A60', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  closingText: { flex: 1, fontSize: 16, lineHeight: 22, fontFamily: 'DMSans_500Medium', color: colors.text },
});
