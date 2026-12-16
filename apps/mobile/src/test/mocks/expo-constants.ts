const extra = { env: 'development', apiBaseUrl: 'http://localhost:3000' };

export default {
  expoConfig: {
    name: 'Giro',
    slug: 'giro',
    version: '1.0.0',
    ios: {
      buildNumber: '1',
      bundleIdentifier: 'com.pitstoplabs.giroapp.dev',
    },
    android: {
      versionCode: 1,
      package: 'com.pitstoplabs.giroapp.dev',
    },
    runtimeVersion: '1.0.0',
    scheme: 'giro',
    extra,
  },
};
