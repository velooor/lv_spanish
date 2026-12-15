/** Version and, in the Android app only, the Upgrade button with a newer-version check (R12). */
import { DeviceCopy } from '../offline/OfflineViews.tsx';
import { useApi } from '../api.ts';
import { useAuth } from '../auth.ts';
import { useAsync } from '../useAsync.ts';
import { useInstance } from '../instance.ts';
import { latestApkUrl, usePlatform } from '../platform.ts';
import { runOf, updateState } from '../version.ts';

const Upgrade = () => {
  const p = usePlatform();
  const instance = useInstance();
  // undefined while the check runs; null when GitHub could not be read.
  const { data: latest } = useAsync(() => p.latestRelease(), []);
  const state = latest === undefined ? null : updateState(p.version, latest);
  const run = latest ? runOf(latest) : null;
  return (
    <>
      <p className={`update ${state ?? 'checking'}`} role="status">
        {state === null && 'Проверяю, есть ли новая версия…'}
        {state === 'newer' && `Есть новая версия: 1.${String(run)}.`}
        {state === 'current' && 'У вас последняя версия.'}
        {state === 'unknown' && 'Не удалось проверить новую версию.'}
      </p>
      <p className="muted">
        Кнопка скачивает последнюю версию (APK); откройте файл, чтобы установить её поверх этой.
      </p>
      <button
        type="button"
        className={`btn wide ${state === 'newer' ? '' : 'ghost'}`}
        onClick={() => {
          p.open(latestApkUrl(instance.apk));
        }}
      >
        Обновить приложение
      </button>
    </>
  );
};

/** The signed-in account and sign-out (R17). */
const Account = () => {
  const api = useApi();
  const auth = useAuth();
  const { data: me } = useAsync(() => api.me(), []);
  return (
    <section className="panel account">
      <p>
        Вы вошли как <b>{me?.email ?? '…'}</b>
      </p>
      <button
        type="button"
        className="btn ghost"
        onClick={() => {
          // Sign out here even if the server cannot be reached; the session is then useless.
          void api.signOut().finally(() => {
            auth.set(null);
          });
        }}
      >
        Выйти
      </button>
    </section>
  );
};

/** On the web: a link to this app's newest APK (user, 2026-12-15), so a phone can install it. */
const GetTheApp = () => {
  const instance = useInstance();
  return (
    <>
      <p className="muted">Веб-версия всегда последняя. Есть приложение для Android:</p>
      <a className="btn wide" href={latestApkUrl(instance.apk)} download>
        Скачать приложение для Android (APK)
      </a>
    </>
  );
};

export const Settings = () => {
  const p = usePlatform();
  return (
    <>
      <h1>Настройки</h1>
      <Account />
      <section className="panel">
        <p>
          Версия <b>{p.version}</b>
        </p>
        {p.native ? <Upgrade /> : <GetTheApp />}
      </section>
      <DeviceCopy />
    </>
  );
};
