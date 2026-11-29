import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

/** Firebase web config: public project identifiers, safe to ship in the app. */
const extra = (Constants.expoConfig?.extra ?? {}) as {
  firebase?: Record<string, string>; googleWebClientId?: string; googleIosClientId?: string;
};
const config = extra.firebase ?? {};

export const firebaseApp = getApps().length ? getApp() : initializeApp(config);

// React Native build of firebase/auth exposes getReactNativePersistence (not in the web typings).
const rnPersistence = (FirebaseAuth as unknown as { getReactNativePersistence: (s: unknown) => FirebaseAuth.Persistence }).getReactNativePersistence;

export const auth = (() => {
  try {
    return FirebaseAuth.initializeAuth(firebaseApp, { persistence: rnPersistence(AsyncStorage) });
  } catch {
    return FirebaseAuth.getAuth(firebaseApp); // already initialised (fast refresh)
  }
})();

export const googleWebClientId = extra.googleWebClientId;
export const googleIosClientId = extra.googleIosClientId;

export const authErrorText = (code: string): string => ({
  'auth/invalid-credential': 'Wrong email or password · गलत ईमेल या पासवर्ड',
  'auth/invalid-email': 'Enter a valid email address',
  'auth/user-disabled': 'This account has been disabled',
  'auth/email-already-in-use': 'An account with this email already exists. Sign in instead.',
  'auth/weak-password': 'Password should be at least 6 characters',
  'auth/too-many-requests': 'Too many attempts. Please wait a minute and try again.',
  'auth/network-request-failed': 'No internet connection',
}[code] ?? 'Something went wrong. Please try again.');
