/** Version and, in the Android app only, the Upgrade button (R12). */
import { LATEST_APK_URL, usePlatform } from '../platform.ts';

export const Settings = () => {
  const p = usePlatform();
  return (
    <>
      <h1>Настройки</h1>
      <section className="panel">
        <p>
          Версия <b>{p.version}</b>
        </p>
        {p.native ? (
          <>
            <p className="muted">
              Кнопка скачивает последнюю версию (APK); откройте файл, чтобы установить её поверх
              этой.
            </p>
            <button
              type="button"
              className="btn wide"
              onClick={() => {
                p.open(LATEST_APK_URL);
              }}
            >
              Обновить приложение
            </button>
          </>
        ) : (
          <p className="muted">Веб-версия всегда последняя.</p>
        )}
      </section>
    </>
  );
};
