/** Shell: top bar, screens by hash (#/stats, #/admin, #/settings), floating nav (DESIGN.md). */
import { useEffect, useState } from 'react';
import { Admin } from './admin/Admin.tsx';
import { useApi } from './api.ts';
import { useSignedIn } from './auth.ts';
import { useKeys } from './keys.ts';
import { Nav } from './Nav.tsx';
import { Settings } from './screens/Settings.tsx';
import { SignIn } from './screens/SignIn.tsx';
import { Stats } from './screens/Stats.tsx';
import { Train } from './screens/Train.tsx';
import { ToastProvider } from './toast.tsx';
import { useInstance } from './instance.ts';
import { useAsync } from './useAsync.ts';

export const SCREENS = [
  { id: 'train', label: 'Учить', icon: '✦' },
  { id: 'stats', label: 'Прогресс', icon: '◔' },
  { id: 'admin', label: 'Материалы', icon: '＋' },
  { id: 'settings', label: 'Настройки', icon: '⚙' },
] as const;
export type ScreenId = (typeof SCREENS)[number]['id'];

/** The screens this user may open: Materials only for admins (R19). */
const screensFor = (admin: boolean) => SCREENS.filter((s) => admin || s.id !== 'admin');

const fromHash = (hash: string, screens: readonly { id: ScreenId }[] = SCREENS): ScreenId => {
  const id = hash.replace(/^#\/?/, '');
  return screens.find((s) => s.id === id)?.id ?? 'train';
};

export const App = () => {
  const instance = useInstance();
  const signedIn = useSignedIn();
  const api = useApi();
  const { data: me } = useAsync(() => (signedIn ? api.me() : Promise.resolve(null)), [signedIn]);
  const admin = me?.admin === true;
  const screens = screensFor(admin);
  const [screen, setScreen] = useState<ScreenId>(() => fromHash(window.location.hash));
  useEffect(() => {
    const onHash = () => {
      setScreen(fromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
    };
  }, []);
  // Keyboard (R15): ← and → move between screens, in the nav's order.
  useKeys((e) => {
    if (!signedIn || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const here = fromHash(window.location.hash, screens);
    const i = screens.findIndex((s) => s.id === here) + (e.key === 'ArrowRight' ? 1 : -1);
    const next = screens[i];
    if (next) window.location.hash = `#/${next.id}`;
  });
  // A learner who opens #/admin sees training (R19); an admin waits for /me before Materials.
  const shown: ScreenId = screen === 'admin' && me !== undefined && !admin ? 'train' : screen;
  return (
    <ToastProvider>
      <div className="shell">
        <header className="topbar">
          <a className="brand" href="#/train">
            <img src={instance.icon} alt="" width={34} height={34} />
            <span>{instance.title}</span>
          </a>
        </header>
        {signedIn ? (
          <>
            <main className="screen" key={screen}>
              {shown === 'train' && <Train admin={admin} />}
              {shown === 'stats' && <Stats />}
              {shown === 'admin' &&
                (me === undefined ? <p className="muted">Загрузка…</p> : <Admin />)}
              {shown === 'settings' && <Settings />}
            </main>
            <Nav items={screens} current={shown} />
          </>
        ) : (
          // R17: no session on this device (first start, after a reinstall or sign-out).
          <main className="screen">
            <SignIn />
          </main>
        )}
      </div>
    </ToastProvider>
  );
};
