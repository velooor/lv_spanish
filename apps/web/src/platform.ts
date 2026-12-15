/** Device facts and side effects, injectable for tests. */
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Capacitor } from '@capacitor/core';
import { SPANISH } from '@lvs/domain';
import { createContext, useContext } from 'react';
import { nativeGoogleSignIn, webGoogleSignIn } from './google.ts';
import { fetchLatestTag } from './version.ts';

/**
 * The newest APK of an instance (R12): GitHub redirects it to the latest release's asset of that
 * name (ci.yml `release` holds one APK per instance).
 */
export const latestApkUrl = (apk: string): string =>
  `https://github.com/velooor/lv_spanish/releases/latest/download/${apk}`;

export interface Platform {
  /** The learner's local date, YYYY-MM-DD. */
  today: () => string;
  native: boolean;
  version: string;
  copy: (text: string) => Promise<void>;
  open: (url: string) => void;
  store: { get: (k: string) => string | null; set: (k: string, v: string) => void };
  /** The newest release's tag on GitHub ("v1.26"), or null when it can't be read (R12). */
  latestRelease: () => Promise<string | null>;
  /**
   * Google sign-in giving an ID token (R17). On the web it draws Google's button into `target`
   * and resolves when the user signs in; in the Android app it opens the account picker at once.
   * Absent in local builds without a client id (they sign in with the dev form).
   */
  googleSignIn?: (target: HTMLElement | null) => Promise<string>;
  /** Says text in the learned language aloud (R16); absent where the device has no speech. */
  speak?: (text: string) => void;
}

/**
 * Speech in the learned language (`locale` of the language profile): the native text-to-speech in the Android app (its WebView has no speech of
 * its own), the browser's speechSynthesis on the web. Slightly slow, for a learner.
 */
export const speaker = (
  native: boolean,
  locale = SPANISH.locale,
): ((text: string) => void) | undefined => {
  if (native)
    return (text) => {
      TextToSpeech.speak({ text, lang: locale, rate: 0.9 }).catch(() => undefined);
    };
  if (typeof window.speechSynthesis === 'undefined') return undefined;
  return (text) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale;
    u.rate = 0.9;
    const voice = synth.getVoices().find((v) => v.lang.startsWith(locale.slice(0, 2)));
    if (voice) u.voice = voice;
    synth.speak(u);
  };
};

const pad = (n: number) => String(n).padStart(2, '0');
export const localDay = (d: Date): string =>
  `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const copyText = (text: string): Promise<void> => navigator.clipboard.writeText(text);

export const browserPlatform = (locale = SPANISH.locale): Platform => {
  const native = Capacitor.isNativePlatform();
  const speak = speaker(native, locale);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const googleSignIn = clientId
    ? native
      ? nativeGoogleSignIn(clientId)
      : webGoogleSignIn(clientId)
    : undefined;
  return {
    ...(speak ? { speak } : {}),
    ...(googleSignIn ? { googleSignIn } : {}),
    today: () => localDay(new Date()),
    native,
    version: import.meta.env.VITE_APP_VERSION ?? 'dev',
    latestRelease: () => fetchLatestTag(),
    copy: copyText,
    // In the Android app a plain navigation is what Capacitor hands to the system browser (which
    // downloads an APK); window.open in its WebView is not reliable. On the web: a new tab.
    open: (url) => {
      if (Capacitor.isNativePlatform()) window.location.assign(url);
      else window.open(url, '_blank');
    },
    store: {
      get: (k) => localStorage.getItem(k),
      set: (k, v) => {
        localStorage.setItem(k, v);
      },
    },
  };
};

export const PlatformContext = createContext<Platform | null>(null);

export const usePlatform = (): Platform => {
  const p = useContext(PlatformContext);
  if (!p) throw new Error('PlatformContext is missing');
  return p;
};
