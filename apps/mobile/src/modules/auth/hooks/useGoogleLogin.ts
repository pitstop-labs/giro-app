import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { completeGoogleSignIn } from '../services/GoogleSignInService';

export function useGoogleLogin() {
  const [error, setError] = useState<string | null>(null);
  const { mutate, isPending } = useMutation({
    mutationFn: completeGoogleSignIn,
    onError: () => setError('Não foi possível entrar com Google. Tente novamente.'),
  });

  function signInWithGoogle(): void {
    setError(null);
    mutate();
  }

  return { signInWithGoogle, isLoading: isPending, error };
}
