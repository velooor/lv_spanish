/** Shell: top bar, screens by hash (#/stats, #/admin, #/settings), bottom nav (DESIGN.md). */
import { useEffect, useState } from 'react';
import { Admin } from './admin/Admin.tsx';
import { Settings } from './screens/Settings.tsx';
import { Stats } from './screens/Stats.tsx';
import { Train } from './screens/Train.tsx';
import { ToastProvider } from './toast.tsx';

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
  return (
    <ToastProvider>
      <div className="shell">
        <header className="topbar">
          <a className="brand" href="#/train">
            <img src="/flag.svg" alt="" width={22} height={22} />
            <span>Español en marcha</span>
          </a>
          <nav className="tabs" aria-label="Разделы">
            {SCREENS.map((s) => (
              <a
                key={s.id}
                href={`#/${s.id}`}
                className="tab"
                aria-current={screen === s.id ? 'page' : undefined}
              >
                <span className="tab-icon" aria-hidden="true">
                  {s.icon}
                </span>
                {s.label}
              </a>
            ))}
          </nav>
        </header>
        <main className="screen" key={screen}>
          {screen === 'train' && <Train />}
          {screen === 'stats' && <Stats />}
          {screen === 'admin' && <Admin />}
          {screen === 'settings' && <Settings />}
        </main>
      </div>
    </ToastProvider>
  );
};
