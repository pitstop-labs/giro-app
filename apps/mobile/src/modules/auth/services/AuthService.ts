import { apiClient } from '@/shared/api';
import { env } from '@/shared/config/env';
import type { AuthTokens } from '@/shared/session';

import type { LoginCredentials } from '../types/auth';

const authPath = `${env.apiUrlPrefix}/auth`;

export const AuthService = {
  login(credentials: LoginCredentials, signal?: AbortSignal): Promise<AuthTokens> {
    return apiClient.post<AuthTokens>(`${authPath}/login`, credentials, { signal });
  },

  googleLogin(idToken: string): Promise<AuthTokens> {
    return apiClient.post<AuthTokens>(`${authPath}/google`, { idToken });
  },

  refresh(refreshToken?: string): Promise<AuthTokens> {
    return apiClient.post<AuthTokens>(
      `${authPath}/refresh`,
      refreshToken ? { refreshToken } : undefined,
      { skipAuthHeader: true, skipAuthRetry: true },
    );
  },

  logout(): Promise<void> {
    return apiClient.post<void>(`${authPath}/logout`, undefined, { skipAuthRetry: true });
  },
};
