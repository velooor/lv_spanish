import type { CapacitorConfig } from '@capacitor/cli';

// The Android shell of the same web build (ADR 0002). The API base is baked in at build time
// (VITE_API_BASE, default in .env.android), so the WebView loads local files and calls the production
// Worker. Its own build folder keeps dist/ (the local preview, same origin) untouched.
const config: CapacitorConfig = {
  appId: 'dev.lvspanish.app',
  appName: 'Español en marcha',
  webDir: 'dist-android',
  android: { backgroundColor: '#141a2e' },
};

export default config;
