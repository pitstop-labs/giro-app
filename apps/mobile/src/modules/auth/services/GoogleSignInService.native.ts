import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isErrorWithCode,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
  statusCodes,
} from 'react-native-nitro-google-signin';

import { sessionManager } from '@/shared/state';

import { AuthService } from './AuthService';

export async function completeGoogleSignIn(): Promise<boolean> {
  try {
    await GoogleOneTapSignIn.checkPlayServices();
    let response = await GoogleOneTapSignIn.signIn();
    if (isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.createAccount();
    }
    if (isCancelledResponse(response)) return false;
    if (!isSuccessResponse(response)) throw new Error('Google account sign-in did not complete');

    const tokens = await AuthService.googleLogin(response.data.idToken);
    await sessionManager.setTokens(tokens);
    return true;
  } catch (cause) {
    if (isErrorWithCode(cause) && cause.code === statusCodes.SIGN_IN_CANCELLED) return false;
    throw cause;
  }
}
