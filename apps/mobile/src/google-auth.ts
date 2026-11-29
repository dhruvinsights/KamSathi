import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import {
  GoogleOneTapSignIn, isNoSavedCredentialFoundResponse, isSuccessResponse,
} from 'react-native-nitro-google-signin';
import { auth, googleIosClientId, googleWebClientId } from './firebase';

if (googleWebClientId) GoogleOneTapSignIn.configure({ webClientId: googleWebClientId, iosClientId: googleIosClientId });

export async function signInWithGoogle() {
  if (!googleWebClientId) {
    throw Object.assign(new Error('Google sign-in is not configured yet.'), { code: 'google_not_configured' });
  }
  await GoogleOneTapSignIn.checkPlayServices();
  let result = await GoogleOneTapSignIn.signIn();
  if (isNoSavedCredentialFoundResponse(result)) result = await GoogleOneTapSignIn.createAccount();
  if (isNoSavedCredentialFoundResponse(result)) result = await GoogleOneTapSignIn.presentExplicitSignIn();
  if (!isSuccessResponse(result)) return null;
  return signInWithCredential(auth, GoogleAuthProvider.credential(result.data.idToken));
}
