/**
 * Sign-in (R17): shown only when this device has no session, so after an install or reinstall.
 * Google's button on the web, the system account picker in the Android app, and an email form in
 * local builds without a Google client id (the server accepts it only locally).
 */
import { useEffect, useRef, useState } from 'react';
import { type SignedIn, useApi } from '../api.ts';
import { useAuth } from '../auth.ts';
import { isGo, useKeys } from '../keys.ts';
import { usePlatform } from '../platform.ts';
import { useLanguage } from '../instance.ts';

export const SignIn = () => {
  const language = useLanguage();
  const api = useApi();
  const auth = useAuth();
  const { googleSignIn, native } = usePlatform();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const button = useRef<HTMLDivElement>(null);

  const finish = async (signIn: Promise<SignedIn>) => {
    setBusy(true);
    setError(null);
    try {
      auth.set((await signIn).token);
    } catch (e) {
      setError(`Не удалось войти: ${(e as Error).message}`);
      setBusy(false);
    }
  };

  // Web: Google draws its button here; the promise resolves when the user signs in.
  useEffect(() => {
    if (!googleSignIn || native) return;
    let live = true;
    googleSignIn(button.current).then(
      (idToken) => {
        if (live) void finish(api.signInGoogle(idToken));
      },
      (e: unknown) => {
        if (live) setError(`Google недоступен: ${(e as Error).message}`);
      },
    );
    return () => {
      live = false;
    };
    // Drawn once: Google's button lives as long as this screen.
  }, []);

  const nativeSignIn = () => {
    if (!googleSignIn || busy) return;
    void finish(googleSignIn(null).then((idToken) => api.signInGoogle(idToken)));
  };
  // Keyboard (R15): Enter starts sign-in in the app (on the web, Google's button takes Tab).
  useKeys((e) => {
    if (native && isGo(e, 'Enter')) {
      e.preventDefault();
      nativeSignIn();
    }
  });

  return (
    <section className="card hero sign-in" aria-label="Вход">
      <h1 lang={language.code}>{language.phrases.welcome}</h1>
      <p>
        Войдите, чтобы прогресс и статистика были только вашими. Материалы — общие для всех. Входить
        нужно один раз на устройстве.
      </p>
      {googleSignIn && !native && <div className="google-button" ref={button} />}
      {googleSignIn && native && (
        <button type="button" className="btn wide" disabled={busy} onClick={nativeSignIn}>
          Войти через Google
          <kbd className="key" aria-hidden="true">
            Enter
          </kbd>
        </button>
      )}
      {!googleSignIn && (
        <DevSignIn onSubmit={(email) => finish(api.signInDev(email))} busy={busy} />
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
};

/** Local builds only: sign in by email without Google (the server refuses it in production). */
const DevSignIn = ({
  onSubmit,
  busy,
}: {
  onSubmit: (email: string) => Promise<void>;
  busy: boolean;
}) => {
  const [email, setEmail] = useState('');
  return (
    <form
      className="dev-sign-in"
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit(email.trim());
      }}
    >
      <label className="field">
        <span>Email (локальная сборка, без Google)</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
        />
      </label>
      <button type="submit" className="btn wide" disabled={busy || email.trim() === ''}>
        Войти
      </button>
    </form>
  );
};
