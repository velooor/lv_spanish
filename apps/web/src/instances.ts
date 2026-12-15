/**
 * The apps built from this code base (ADR 0003): one per language, each with its own Worker, D1,
 * web site, APK, users and materials. Chosen at build time by VITE_INSTANCE (default: spanish).
 * Plain data with no imports: vite.config.ts and capacitor.config.ts read it too.
 */
export interface Instance {
  id: 'spanish' | 'polish';
  /** The app's name: title bar, top bar, launcher. */
  title: string;
  /** The language being learned (`@lvs/domain` languageFor). */
  language: 'es' | 'pl';
  /** The Android application id (a product flavor in android/app/build.gradle). */
  appId: string;
  /** The APK's file name in the GitHub release (ci.yml `release`). */
  apk: string;
  /** The production Worker, called by the APK. */
  apiBase: string;
  /** The icon master (favicon, top bar; the Android icons are rendered from it). */
  icon: string;
}

export const INSTANCES: Readonly<Record<Instance['id'], Instance>> = {
  spanish: {
    id: 'spanish',
    title: 'Español en marcha',
    language: 'es',
    appId: 'dev.lvspanish.app',
    apk: 'lv-espanol.apk',
    apiBase: 'https://lv-spanish.lv-api.workers.dev',
    icon: '/icon.svg',
  },
  // User, 2026-12-15: "Krok po kroku", the Polish flag with the EU stars as in the Spanish app.
  polish: {
    id: 'polish',
    title: 'Krok po kroku',
    language: 'pl',
    appId: 'dev.lvpolish.app',
    apk: 'lv-polski.apk',
    apiBase: 'https://lv-polish.lv-api.workers.dev',
    icon: '/pl/icon.svg',
  },
};

/** The instance named by the build; Spanish when none is named. */
export const instanceFor = (id: string | undefined): Instance => {
  if (id === undefined || id === '') return INSTANCES.spanish;
  if (id === 'spanish' || id === 'polish') return INSTANCES[id];
  throw new Error(`Unknown instance "${id}" (VITE_INSTANCE: spanish or polish)`);
};
