import { beforeEach, describe, expect, it } from 'vitest';

import { sessionAtom } from '@/shared/state/sessionAtom';
import { backend } from '@/test/mocks/backend';
import { googleSdk } from '@/test/mocks/react-native-nitro-google-signin';
import { getDefaultStore } from 'jotai';

import { completeGoogleSignIn } from '../services/GoogleSignInService.native';

describe('completeGoogleSignIn', () => {
  beforeEach(() => {
    googleSdk.checkPlayServices.mockReset().mockResolvedValue(undefined);
    googleSdk.signIn.mockReset();
    googleSdk.createAccount.mockReset();
  });

  it('creates a Giro session after Google returns an ID token', async () => {
    googleSdk.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'native-id-token' } });

    await expect(completeGoogleSignIn()).resolves.toBe(true);

    expect(backend.googleLoginCalls).toEqual(['native-id-token']);
    expect(getDefaultStore().get(sessionAtom)).toBe('google-access');
  });

  it('leaves the user signed out when Google sign-in is cancelled', async () => {
    googleSdk.signIn.mockResolvedValue({ type: 'cancelled', data: null });

    await expect(completeGoogleSignIn()).resolves.toBe(false);

    expect(backend.googleLoginCalls).toHaveLength(0);
    expect(getDefaultStore().get(sessionAtom)).toBeNull();
  });

  it('creates an account when no saved Google credential exists', async () => {
    googleSdk.signIn.mockResolvedValue({ type: 'noSavedCredentialFound', data: null });
    googleSdk.createAccount.mockResolvedValue({ type: 'success', data: { idToken: 'new-id-token' } });

    await expect(completeGoogleSignIn()).resolves.toBe(true);

    expect(googleSdk.createAccount).toHaveBeenCalledOnce();
    expect(backend.googleLoginCalls).toEqual(['new-id-token']);
    expect(getDefaultStore().get(sessionAtom)).toBe('google-access');
  });

  it('does not change the session when the Giro API rejects the Google token', async () => {
    backend.rejectGoogleLogin = true;
    googleSdk.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'expired-id-token' } });

    await expect(completeGoogleSignIn()).rejects.toMatchObject({ status: 401 });

    expect(getDefaultStore().get(sessionAtom)).toBeNull();
  });
});
