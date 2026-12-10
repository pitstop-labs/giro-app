import { backend } from '@/test/mocks/backend';

import { AuthService } from '../services/AuthService';

describe('AuthService', () => {
  it('sends the Google ID token to the Giro session endpoint', async () => {
    const tokens = await AuthService.googleLogin('opaque-google-id-token');

    expect(tokens).toEqual({ accessToken: 'google-access', refreshToken: 'google-refresh' });
    expect(backend.googleLoginCalls).toEqual(['opaque-google-id-token']);
  });

  it('surfaces recoverable Google authentication failures', async () => {
    backend.rejectGoogleLogin = true;

    await expect(AuthService.googleLogin('expired-google-id-token')).rejects.toMatchObject({ status: 401 });
  });

  it('login returns tokens on success', async () => {
    const tokens = await AuthService.login({ email: 'a@b.com', password: 'secret' });
    expect(tokens).toEqual({ accessToken: 'access-1', refreshToken: 'refresh-1' });
  });

  it('login throws ApiError on invalid credentials', async () => {
    await expect(
      AuthService.login({ email: 'a@b.com', password: 'wrong-password' }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('refresh rotates tokens via backend', async () => {
    const tokens = await AuthService.refresh('refresh-1');
    expect(tokens).toEqual({ accessToken: 'access-1.rot', refreshToken: 'refresh-1.rot' });
    expect(backend.refreshCalls).toBe(1);
  });

  it('refresh without a token relies on the cookie (web flow)', async () => {
    const tokens = await AuthService.refresh(undefined);
    expect(tokens).toEqual({ accessToken: 'access-1.rot', refreshToken: 'refresh-1.rot' });
  });

  it('refresh rejects with invalid refresh token', async () => {
    await expect(AuthService.refresh('nope')).rejects.toMatchObject({ status: 401 });
  });

  it('logout resolves with 204', async () => {
    await expect(AuthService.logout()).resolves.toBeUndefined();
  });
});
