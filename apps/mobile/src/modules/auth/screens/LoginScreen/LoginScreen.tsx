import { ScrollView, View } from 'react-native';

import { Button, Text, Icons } from '@/shared/design-system';
import { ControlledTextField, Form } from '@/shared/components/form';

import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { useGoogleLogin, useLoginForm } from '../../hooks';
import { isGoogleSignInConfigured } from '../../bootstrap';

export function LoginScreen() {
  const { form, onSubmit, isLoading } = useLoginForm();
  const googleLogin = useGoogleLogin();
  const serverError = form.formState.errors.root?.server?.message;

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      contentContainerClassName="flex-1 justify-center px-6"
      keyboardShouldPersistTaps="handled"
    >
      <Text variant="heading3" className="text-center">
        Login
      </Text>
      <Text variant="body" className="mt-2 text-center text-gray-500">
        Formulário de referência: RHF + Zod + Design System
      </Text>

      <Form form={form} className="mt-6">
        <ControlledTextField
          name="email"
          label="E-mail"
          placeholder="Digite seu e-mail"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />

        <ControlledTextField
          name="password"
          label="Senha"
          placeholder="Digite sua senha"
          secureTextEntry
          autoComplete="password"
        />

        {serverError ? (
          <Text variant="caption" className="text-red-600">
            {serverError}
          </Text>
        ) : null}

        <Button onPress={onSubmit} loading={isLoading} disabled={isLoading}>
          {isLoading ? 'Entrando...' : 'Entrar'}
        </Button>
      </Form>
      {isGoogleSignInConfigured() ? (
        <>
          <Button
            loading={googleLogin.isLoading}
            disabled={isLoading || googleLogin.isLoading}
            accessibilityLabel="Entrar com Google"
            onPress={() => void googleLogin.signInWithGoogle()}
            className="mt-4 bg-red-600 active:bg-red-700"
          >
            <View className="flex-row justify-center items-center gap-2">
              <Icons.AntDesign name="google" size={24} color="white" />
              <Text className="text-white">Entrar com Google</Text>
            </View>
          </Button>

          {googleLogin.error ? (
            <Text variant="caption" className="mt-2 text-center text-red-600">
              {googleLogin.error}
            </Text>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}
