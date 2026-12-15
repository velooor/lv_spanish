/** Shell: top bar, screens by hash (#/stats, #/admin, #/settings), floating nav (DESIGN.md). */
import { useEffect, useState } from 'react';
import { Admin } from './admin/Admin.tsx';
import { useSignedIn } from './auth.ts';
import { useKeys } from './keys.ts';
import { Nav } from './Nav.tsx';
import { Settings } from './screens/Settings.tsx';
import { SignIn } from './screens/SignIn.tsx';
import { Stats } from './screens/Stats.tsx';
import { Train } from './screens/Train.tsx';
import { ToastProvider } from './toast.tsx';
import { useInstance } from './instance.ts';

export const SCREENS = [
  { id: 'train', label: 'Учить', icon: '✦' },
  { id: 'stats', label: 'Прогресс', icon: '◔' },
  { id: 'admin', label: 'Материалы', icon: '＋' },
  { id: 'settings', label: 'Настройки', icon: '⚙' },
] as const;
export type ScreenId = (typeof SCREENS)[number]['id'];

const fromHash = (hash: string): ScreenId => {
  const id = hash.replace(/^#\/?/, '');
  return SCREENS.find((s) => s.id === id)?.id ?? 'train';
};

export const App = () => {
  const instance = useInstance();
  const signedIn = useSignedIn();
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
    const here = fromHash(window.location.hash);
    const i = SCREENS.findIndex((s) => s.id === here) + (e.key === 'ArrowRight' ? 1 : -1);
    const next = SCREENS[i];
    if (next) window.location.hash = `#/${next.id}`;
  });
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
              {screen === 'train' && <Train />}
              {screen === 'stats' && <Stats />}
              {screen === 'admin' && <Admin />}
              {screen === 'settings' && <Settings />}
            </main>
            <Nav items={SCREENS} current={screen} />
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
