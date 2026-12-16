import { GoogleOneTapSignIn } from 'react-native-nitro-google-signin';

export function configureGoogleSignIn(options: { webClientId: string; iosClientId?: string }): void {
  GoogleOneTapSignIn.configure(options);
}
