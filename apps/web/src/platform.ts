/** Device facts and side effects, injectable for tests. */
import { Capacitor } from '@capacitor/core';
import { createContext, useContext } from 'react';

/** The newest APK itself (R12): GitHub redirects it to the latest release's asset (ci.yml `release`). */
export const LATEST_APK_URL =
  'https://github.com/velooor/lv_spanish/releases/latest/download/lv-espanol.apk';

export interface Platform {
  /** The learner's local date, YYYY-MM-DD. */
  today: () => string;
  native: boolean;
  version: string;
  copy: (text: string) => Promise<void>;
  open: (url: string) => void;
  store: { get: (k: string) => string | null; set: (k: string, v: string) => void };
}

const pad = (n: number) => String(n).padStart(2, '0');
export const localDay = (d: Date): string =>
  `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const copyText = (text: string): Promise<void> => navigator.clipboard.writeText(text);

export const browserPlatform = (): Platform => ({
  today: () => localDay(new Date()),
  native: Capacitor.isNativePlatform(),
  version: import.meta.env.VITE_APP_VERSION ?? 'dev',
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
});

export const PlatformContext = createContext<Platform | null>(null);

export const usePlatform = (): Platform => {
  const p = useContext(PlatformContext);
  if (!p) throw new Error('PlatformContext is missing');
  return p;
};
