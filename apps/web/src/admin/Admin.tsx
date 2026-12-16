/** Materials (R1–R4; admins only, R19): topics, admins, import, prompt, then the words (long) last. */
import { useApi } from '../api.ts';
import { useNoNetwork } from '../offline/OfflineViews.tsx';
import { useAsync } from '../useAsync.ts';
import { AdminsPanel } from './AdminsPanel.tsx';
import { ImportPanel } from './ImportPanel.tsx';
import { PromptsPanel } from './PromptsPanel.tsx';
import { TopicsPanel } from './TopicsPanel.tsx';
import { WordsPanel } from './WordsPanel.tsx';

export const Admin = () => {
  const api = useApi();
  const noNetwork = useNoNetwork();
  const { data: topics, error, reload } = useAsync(() => api.topics(), []);
  if (noNetwork)
    return (
      <>
        <h1>Материалы</h1>
        <p className="muted">Нужно подключение к интернету: материалы меняются на сервере.</p>
      </>
    );
  if (error) return <p className="error">Не удалось загрузить темы: {error}</p>;
  if (!topics) return <p className="muted">Загрузка…</p>;
  return (
    <>
      <h1>Материалы</h1>
      <TopicsPanel topics={topics} onChange={reload} />
      {/* Admins before the long word list, so they are not lost at the bottom (user, 2026-12-16). */}
      <AdminsPanel />
      <ImportPanel topics={topics} onSaved={reload} />
      <PromptsPanel />
      <WordsPanel topics={topics} onChange={reload} />
    </>
  );
};
