import type { AuthTokens } from '@/shared/session';

export interface TestBackend {
  refreshCalls: number;
  validRefreshToken: string;
  tokens: AuthTokens;
  failRefresh: boolean;
  rejectLogin: boolean;
  googleLoginCalls: string[];
  rejectGoogleLogin: boolean;
}

export const backend: TestBackend = {
  refreshCalls: 0,
  validRefreshToken: 'refresh-1',
  tokens: { accessToken: 'access-1', refreshToken: 'refresh-1' },
  failRefresh: false,
  rejectLogin: false,
  googleLoginCalls: [],
  rejectGoogleLogin: false,
};

export function resetBackend(): void {
  backend.refreshCalls = 0;
  backend.validRefreshToken = 'refresh-1';
  backend.tokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };
  backend.failRefresh = false;
  backend.rejectLogin = false;
  backend.googleLoginCalls = [];
  backend.rejectGoogleLogin = false;
}
