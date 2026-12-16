import { sessionManager } from '@/shared/state';
import { Platform } from 'react-native';

import { env } from '@/shared/config/env';
import { AuthService } from './services';
import { configureGoogleSignIn } from './configureGoogleSignIn';

export function configureAuthSession(): void {
  sessionManager.configure(AuthService.refresh);
  if (isGoogleSignInConfigured()) {
    configureGoogleSignIn({
      webClientId: env.googleWebClientId!,
      iosClientId: env.googleIosClientId,
    });
  }
}

export function isGoogleSignInConfigured(): boolean {
  return Platform.OS !== 'web' && Boolean(
    env.googleWebClientId && (Platform.OS !== 'ios' || env.googleIosClientId),
  );
}
