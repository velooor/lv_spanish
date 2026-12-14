/** Topics in book order: add, rename, move, delete (R1). */
import { useState } from 'react';
import { type Topic, useApi } from '../api.ts';
import { useAction } from './useAction.ts';

export const TopicsPanel = ({ topics, onChange }: { topics: Topic[]; onChange: () => void }) => {
  const api = useApi();
  const { busy, run } = useAction();
  const [title, setTitle] = useState('');
  const act = async (a: () => Promise<unknown>, done?: string) => {
    if (await run(a, done)) onChange();
  };
  return (
    <section className="panel" aria-labelledby="topics-h">
      <h2 id="topics-h">Темы</h2>
      <ul className="list">
        {topics.map((t, i) => (
          <TopicRow key={t.id} topic={t} index={i} count={topics.length} busy={busy} act={act} />
        ))}
      </ul>
      <form
        className="row"
        style={{ marginTop: '0.75rem' }}
        onSubmit={(e) => {
          e.preventDefault();
          void act(() => api.createTopic(title.trim()), 'Тема добавлена').then(() => {
            setTitle('');
          });
        }}
      >
        <label className="field grow" style={{ margin: 0 }}>
          <span className="sr-only">Новая тема</span>
          <input
            placeholder="Новая тема, например «Unidad 3. La familia»"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
            }}
          />
        </label>
        <button className="btn" disabled={busy || title.trim() === ''}>
          Добавить тему
        </button>
      </form>
    </section>
  );
};

interface RowProps {
  topic: Topic;
  index: number;
  count: number;
  busy: boolean;
  act: (a: () => Promise<unknown>, done?: string) => Promise<void>;
}

const TopicRow = ({ topic: t, index: i, count, busy, act }: RowProps) => {
  const api = useApi();
  const [editing, setEditing] = useState<string | null>(null);
  if (editing !== null)
    return (
      <li>
        <form
          className="row grow"
          onSubmit={(e) => {
            e.preventDefault();
            void act(
              () => api.updateTopic(t.id, { title: editing.trim() }),
              'Тема переименована',
            ).then(() => {
              setEditing(null);
            });
          }}
        >
          <label className="field grow" style={{ margin: 0 }}>
            <span className="sr-only">Название</span>
            <input
              value={editing}
              onChange={(e) => {
                setEditing(e.target.value);
              }}
              autoFocus
            />
          </label>
          <button className="btn small" disabled={busy || editing.trim() === ''}>
            Сохранить
          </button>
        </form>
      </li>
    );
  return (
    <li className="topic-row">
      <span className="grow">
        {t.title}{' '}
        <span className="muted meta">
          {t.words} сл. · {t.grammar} грам. · {t.verbs} гл.
        </span>
      </span>
      <button
        type="button"
        className="btn ghost small"
        aria-label={`Выше: ${t.title}`}
        disabled={busy || i === 0}
        onClick={() => void act(() => api.updateTopic(t.id, { position: i - 1 }))}
      >
        ↑
      </button>
      <button
        type="button"
        className="btn ghost small"
        aria-label={`Ниже: ${t.title}`}
        disabled={busy || i === count - 1}
        onClick={() => void act(() => api.updateTopic(t.id, { position: i + 1 }))}
      >
        ↓
      </button>
      <button
        type="button"
        className="btn ghost small"
        onClick={() => {
          setEditing(t.title);
        }}
      >
        Изменить
      </button>
      <button
        type="button"
        className="btn ghost small danger"
        disabled={busy}
        onClick={() => {
          if (window.confirm(`Удалить тему «${t.title}»? Слова останутся в банке без темы.`))
            void act(() => api.deleteTopic(t.id), 'Тема удалена');
        }}
      >
        Удалить
      </button>
    </li>
  );
};
