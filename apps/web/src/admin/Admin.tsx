/** Materials (R1–R4; admins only, R19): topics, import, prompts and a manual word, sharing one topic list. */
import { useApi } from '../api.ts';
import { useAsync } from '../useAsync.ts';
import { AddWord } from './AddWord.tsx';
import { AdminsPanel } from './AdminsPanel.tsx';
import { ImportPanel } from './ImportPanel.tsx';
import { PromptsPanel } from './PromptsPanel.tsx';
import { TopicsPanel } from './TopicsPanel.tsx';
import { WordsPanel } from './WordsPanel.tsx';

export const Admin = () => {
  const api = useApi();
  const { data: topics, error, reload } = useAsync(() => api.topics(), []);
  if (error) return <p className="error">Не удалось загрузить темы: {error}</p>;
  if (!topics) return <p className="muted">Загрузка…</p>;
  return (
    <>
      <h1>Материалы</h1>
      <TopicsPanel topics={topics} onChange={reload} />
      <ImportPanel topics={topics} onSaved={reload} />
      <PromptsPanel />
      <AddWord topics={topics} onSaved={reload} />
      <WordsPanel topics={topics} onChange={reload} />
      <AdminsPanel />
    </>
  );
};
