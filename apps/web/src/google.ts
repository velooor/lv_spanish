/**
 * Google sign-in (R17), giving a Google ID token for the server to check.
 * - Web: Google Identity Services draws its own button into the page and calls back with the token.
 * - Android app: Google blocks sign-in inside WebViews, so the native plugin shows the system
 *   account picker (@capgo/capacitor-social-login, the Capacitor 8 line).
 */
import { SocialLogin } from '@capgo/capacitor-social-login';

/** The slice of Google Identity Services this app uses. */
interface Gis {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void;
      renderButton: (el: HTMLElement, o: Record<string, string | number>) => void;
    };
  };
}
declare global {
  interface Window {
    google?: Gis;
  }
}

const GIS_SRC = 'https://accounts.google.com/gsi/client';

const loadGis = (): Promise<Gis> =>
  new Promise((resolve, reject) => {
    if (window.google) {
      resolve(window.google);
      return;
    }
    const s = document.createElement('script');
    s.src = GIS_SRC;
    s.async = true;
    s.onload = () => {
      if (window.google) resolve(window.google);
      else reject(new Error('Google sign-in did not load'));
    };
    s.onerror = () => {
      reject(new Error('Google sign-in did not load'));
    };
    document.head.append(s);
  });

/** Web: draws Google's button into `target`; resolves with the ID token once the user signs in. */
export const webGoogleSignIn =
  (clientId: string) =>
  async (target: HTMLElement | null): Promise<string> => {
    if (!target) throw new Error('No place for the Google button');
    const gis = await loadGis();
    return new Promise((resolve) => {
      gis.accounts.id.initialize({
        client_id: clientId,
        callback: (r) => {
          resolve(r.credential);
        },
      });
      gis.accounts.id.renderButton(target, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'signin_with',
        locale: 'ru',
        width: 280,
      });
    });
  };

/** Android app: the system account picker; resolves with the ID token. */
export const nativeGoogleSignIn = (clientId: string) => {
  let ready: Promise<void> | undefined;
  return async (): Promise<string> => {
    ready ??= SocialLogin.initialize({ google: { webClientId: clientId } });
    await ready;
    const { result } = await SocialLogin.login({ provider: 'google', options: {} });
    const idToken = 'idToken' in result ? result.idToken : null;
    if (!idToken) throw new Error('Google returned no ID token');
    return idToken;
  };
};
