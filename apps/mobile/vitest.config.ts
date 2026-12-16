import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.?(c|m)[jt]s?(x)'],
    testTimeout: 10000,
  },
  resolve: {
    alias: {
      '@/assets': path.resolve(__dirname, 'assets'),
      '@': path.resolve(__dirname, 'src'),
      'expo-secure-store': path.resolve(__dirname, 'src/test/mocks/expo-secure-store.ts'),
      'expo-constants': path.resolve(__dirname, 'src/test/mocks/expo-constants.ts'),
      '@sentry/react-native': path.resolve(__dirname, 'src/test/mocks/sentry-react-native.ts'),
      'react-native': path.resolve(__dirname, 'src/test/mocks/react-native.ts'),
      'react-native-nitro-google-signin': path.resolve(__dirname, 'src/test/mocks/react-native-nitro-google-signin.ts'),
    },
  },
  esbuild: {
    target: 'node22',
  },
});
