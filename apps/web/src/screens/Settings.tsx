/** Version and, in the Android app only, the Upgrade button with a newer-version check (R12). */
import { useAsync } from '../useAsync.ts';
import { LATEST_APK_URL, usePlatform } from '../platform.ts';
import { runOf, updateState } from '../version.ts';

const Upgrade = () => {
  const p = usePlatform();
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
          p.open(LATEST_APK_URL);
        }}
      >
        Обновить приложение
      </button>
    </>
  );
};

export const Settings = () => {
  const p = usePlatform();
  return (
    <>
      <h1>Настройки</h1>
      <section className="panel">
        <p>
          Версия <b>{p.version}</b>
        </p>
        {p.native ? <Upgrade /> : <p className="muted">Веб-версия всегда последняя.</p>}
      </section>
    </>
  );
};
