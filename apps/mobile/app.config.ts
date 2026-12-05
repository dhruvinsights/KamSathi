import type { ExpoConfig } from 'expo/config';

const IS_PROD = process.env.APP_VARIANT === 'production';
const GOOGLE_IOS_URL_SCHEME = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;
const plugins: ExpoConfig['plugins'] = [
    ['expo-splash-screen', { image: './assets/art/mascot.png', imageWidth: 180, resizeMode: 'contain', backgroundColor: '#F6F4F1' }],
    'expo-secure-store',
    [
      'react-native-audio-api',
      {
        iosBackgroundMode: false,
        iosMicrophonePermission: 'KamSathi listens when you tap the mic so you can report issues by voice.',
        androidPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'],
        androidForegroundService: false,
      },
    ],
    ['expo-build-properties', { android: { usesCleartextTraffic: !IS_PROD }, ios: { deploymentTarget: '16.4' } }],
  ];
if (GOOGLE_IOS_URL_SCHEME) plugins.push(['react-native-nitro-google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }]);
plugins.push('./plugins/with-google-modular-headers');
plugins.push('./plugins/with-voice-launch');
// "Hi KamSathi" on the Home screen: the phone's own speech recognizer, on-device where available.
plugins.push(['expo-speech-recognition', {
  microphonePermission: 'KamSathi uses the microphone so you can talk to it.',
  speechRecognitionPermission: 'KamSathi listens for “Hi KamSathi” while it is open on the Home screen, so you can start without tapping.',
  androidSpeechServicePackages: ['com.google.android.googlequicksearchbox', 'com.google.android.as'],
}]);

const config: ExpoConfig = {
  name: 'KamSathi AI',
  slug: 'kamsathi',
  scheme: 'kamsathi',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/art/app-icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#F6F4F1',
  ios: {
    bundleIdentifier: 'com.dhruvinsights.kamsathi',
    appleTeamId: process.env.APPLE_TEAM_ID,
    supportsTablet: false,
    infoPlist: {
      NSMicrophoneUsageDescription: 'KamSathi listens when you tap the mic so you can report issues by voice.',
      // Local dev talks to services on the laptop over the LAN.
      NSAppTransportSecurity: IS_PROD ? undefined : { NSAllowsArbitraryLoads: true, NSAllowsLocalNetworking: true },
      NSLocalNetworkUsageDescription: 'Connects to the KamSathi services on your local network during development.',
    },
  },
  android: {
    package: 'com.dhruvinsights.kamsathi',
    adaptiveIcon: {
      foregroundImage: './assets/art/adaptive-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#8E7CA3',
    },
    permissions: ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'],
  },
  plugins,
  extra: {
    opsUrl: process.env.EXPO_PUBLIC_OPS_URL,
    agentUrl: process.env.EXPO_PUBLIC_AGENT_URL,
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    // Firebase web config: public identifiers (protect with Firebase security rules and API key restrictions).
    firebase: {
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    },
  },
};

export default config;
