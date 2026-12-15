/** What the Android app shows about its offline copy (R20, DESIGN.md § Offline). */
import { useOffline } from './offline.ts';

const answersWord = (n: number) => {
  const tens = n % 100;
  const ones = n % 10;
  if (tens >= 11 && tens <= 14) return 'ответов';
  if (ones === 1) return 'ответ';
  if (ones >= 2 && ones <= 4) return 'ответа';
  return 'ответов';
};

/** «N ответов ждут отправки» / «ждёт» for one. */
export const pendingText = (n: number) =>
  `${String(n)} ${answersWord(n)} ${n % 10 === 1 && n % 100 !== 11 ? 'ждёт' : 'ждут'} отправки`;

/** Under the title: «Офлайн» while the server is out of reach, and the unsent answers. */
export const OfflineBadge = () => {
  const o = useOffline();
  if (!o || (o.status.online && o.status.pending === 0)) return null;
  return (
    <p className="offline-badge" role="status">
      {!o.status.online && <span className="offline-pill">Офлайн</span>}
      {o.status.pending > 0 && <span>{pendingText(o.status.pending)}</span>}
    </p>
  );
};

const when = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Settings, Android only: the copy's age, the unsent answers and a sync on demand. */
export const DeviceCopy = () => {
  const o = useOffline();
  if (!o) return null;
  const { status, offline } = o;
  return (
    <section className="panel" aria-labelledby="copy-h">
      <h2 id="copy-h">Данные на устройстве</h2>
      <p className="muted">
        Можно заниматься без интернета; ответы отправятся, когда появится связь.
      </p>
      <p>
        {status.syncedAt ? `Обновлено: ${when(status.syncedAt)}` : 'Ещё не скачаны'}
        {status.online ? '' : ' · сейчас офлайн'}
      </p>
      <p>{status.pending > 0 ? pendingText(status.pending) : 'Все ответы отправлены'}</p>
      <button
        type="button"
        className="btn ghost"
        disabled={status.syncing}
        onClick={() => {
          void offline.sync();
        }}
      >
        {status.syncing ? 'Обновление…' : 'Обновить сейчас'}
      </button>
    </section>
  );
};

/** Materials need the server: offline, a clear line instead of failing panels. */
export const useNoNetwork = () => {
  const o = useOffline();
  return o !== null && !o.status.online;
};
