import type { ConfigContext, ExpoConfig } from 'expo/config';

type AppEnvironment = 'development' | 'preview' | 'production';

function resolveBuildEnvironment(value: string | undefined): AppEnvironment {
  if (value === 'preview' || value === 'production') {
    return value;
  }
  return 'development';
}

const ENVIRONMENT = resolveBuildEnvironment(process.env.EXPO_PUBLIC_ENV);
const BUNDLE_BASE = process.env.APP_BUNDLE_IDENTIFIER_BASE ?? 'com.pitstoplabs.giroapp';
const EAS_PROJECT_ID = 'b7291a7c-2a6e-4d30-bb00-0c933f7b73b3';
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

const googlePlugins: ExpoConfig['plugins'] = GOOGLE_IOS_CLIENT_ID
  ? [[
      'react-native-nitro-google-signin',
      { iosUrlScheme: GOOGLE_IOS_CLIENT_ID.split('.').reverse().join('.') },
    ]]
  : [];

const API_URLS: Record<AppEnvironment, string> = {
  development: 'http://localhost:3000',
  preview: 'https://PREVIEW_API_URL',
  production: 'https://PRODUCTION_API_URL',
};

const IDENTIFIERS: Record<AppEnvironment, string> = {
  development: `${BUNDLE_BASE}.dev`,
  preview: `${BUNDLE_BASE}.preview`,
  production: BUNDLE_BASE,
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Giro',
  slug: 'giro',
  owner: 'pitstoplabs',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'giro',
  userInterfaceStyle: 'automatic',

  ios: {
    ...config.ios,
    icon: './assets/expo.icon',
    bundleIdentifier: IDENTIFIERS[ENVIRONMENT],
  },

  android: {
    ...config.android,
    package: IDENTIFIERS[ENVIRONMENT],
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },

  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },

  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#208AEF',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
    [
      '@sentry/react-native',
      {
        organization: 'PLACEHOLDER_ORG',
        project: 'PLACEHOLDER_PROJECT',
      },
    ],
    ...googlePlugins,
  ],

  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },

  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    enabled: ENVIRONMENT !== 'development',
    fallbackToCacheTimeout: 0,
  },
  runtimeVersion: { policy: 'fingerprint' },

  extra: {
    env: ENVIRONMENT,
    apiBaseUrl: process.env.EXPO_PUBLIC_API_URL ?? API_URLS[ENVIRONMENT],
    sentry: {
      dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    },
    posthog: {
      key: process.env.EXPO_PUBLIC_POSTHOG_KEY,
    },
    google: {
      webClientId: GOOGLE_WEB_CLIENT_ID,
      iosClientId: GOOGLE_IOS_CLIENT_ID,
    },
    eas: {
      projectId: EAS_PROJECT_ID,
    },
  },
});
