import { vi } from 'vitest';

export const googleSdk = {
  checkPlayServices: vi.fn().mockResolvedValue(undefined),
  signIn: vi.fn(),
  createAccount: vi.fn(),
  configure: vi.fn(),
};

export const GoogleOneTapSignIn = googleSdk;
export const isSuccessResponse = (response: { type: string; data?: unknown }) => response.type === 'success' && response.data != null;
export const isNoSavedCredentialFoundResponse = (response: { type: string }) => response.type === 'noSavedCredentialFound';
export const isCancelledResponse = (response: { type: string }) => response.type === 'cancelled';
export const isErrorWithCode = (error: unknown): error is { code: string } =>
  typeof error === 'object' && error !== null && 'code' in error;
export const statusCodes = { SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED' };
