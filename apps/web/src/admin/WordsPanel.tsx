/** Words of a topic (or of the bank without a topic): browse, edit, move, delete. */
import { useState } from 'react';
import { type Topic, useApi, type WordRow } from '../api.ts';
import { useAsync } from '../useAsync.ts';
import { useAction } from './useAction.ts';
import { useLanguage } from '../instance.ts';

type Scope = number | 'none';

export const WordsPanel = ({ topics, onChange }: { topics: Topic[]; onChange: () => void }) => {
  const api = useApi();
  const [scope, setScope] = useState<Scope | null>(null);
  const current: Scope = scope ?? topics[0]?.id ?? 'none';
  const { data: words, error, reload } = useAsync(() => api.words(current), [current]);
  const changed = () => {
    reload();
    onChange();
  };
  return (
    <section className="panel" aria-labelledby="words-h">
      <h2 id="words-h">Слова</h2>
      <label className="field">
        Показать
        <select
          value={String(current)}
          onChange={(e) => {
            setScope(e.target.value === 'none' ? 'none' : Number(e.target.value));
          }}
        >
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
          <option value="none">Без темы</option>
        </select>
      </label>
      {error && <p className="error">Не удалось загрузить слова: {error}</p>}
      {words?.length === 0 && <p className="muted">Здесь пока нет слов.</p>}
      <ul className="list">
        {words?.map((w) => (
          <WordRowView key={w.id} word={w} topics={topics} onChange={changed} />
        ))}
      </ul>
    </section>
  );
};

interface RowProps {
  word: WordRow;
  topics: Topic[];
  onChange: () => void;
}

const WordRowView = ({ word: w, topics, onChange }: RowProps) => {
  const api = useApi();
  const language = useLanguage();
  const { busy, run } = useAction();
  const [draft, setDraft] = useState<{
    es: string;
    ru: string;
    note: string;
    topicId: string;
  } | null>(null);
  if (draft)
    return (
      <li className="topic-row">
        <WordForm
          draft={draft}
          topics={topics}
          busy={busy}
          onDraft={setDraft}
          onSave={(next) => {
            void run(() => api.updateWord(w.id, next), 'Слово сохранено').then((ok) => {
              if (!ok) return;
              setDraft(null);
              onChange();
            });
          }}
        />
      </li>
    );
  return (
    <li className="topic-row">
      <span className="grow">
        <span lang={language.code}>
          <b>{w.es}</b>
        </span>{' '}
        — {w.ru}
        {w.note && <span className="muted meta">{w.note}</span>}
      </span>
      <button
        type="button"
        className="btn ghost small"
        onClick={() => {
          setDraft({
            es: w.es,
            ru: w.ru,
            note: w.note ?? '',
            topicId: w.topicId === null ? '' : String(w.topicId),
          });
        }}
      >
        Изменить
      </button>
      <button
        type="button"
        className="btn ghost small danger"
        disabled={busy}
        onClick={() => {
          if (window.confirm(`Удалить «${w.es}» вместе с прогрессом?`))
            void run(() => api.deleteWord(w.id), 'Слово удалено').then((ok) => {
              if (ok) onChange();
            });
        }}
      >
        Удалить
      </button>
    </li>
  );
};

interface Draft {
  es: string;
  ru: string;
  note: string;
  topicId: string;
}

interface FormProps {
  draft: Draft;
  topics: Topic[];
  busy: boolean;
  onDraft: (d: Draft | null) => void;
  onSave: (w: { es: string; ru: string; note?: string; topicId: number | null }) => void;
}

const WordForm = ({ draft, topics, busy, onDraft, onSave }: FormProps) => {
  const language = useLanguage();
  return (
    <form
      className="grow"
      onSubmit={(e) => {
        e.preventDefault();
        const note = draft.note.trim();
        onSave({
          es: draft.es.trim(),
          ru: draft.ru.trim(),
          topicId: draft.topicId === '' ? null : Number(draft.topicId),
          ...(note ? { note } : {}),
        });
      }}
    >
      <label className="field">
        По-испански
        <input
          value={draft.es}
          lang={language.code}
          onChange={(e) => {
            onDraft({ ...draft, es: e.target.value });
          }}
        />
      </label>
      <label className="field">
        Перевод
        <input
          value={draft.ru}
          onChange={(e) => {
            onDraft({ ...draft, ru: e.target.value });
          }}
        />
      </label>
      <label className="field">
        Заметка
        <input
          value={draft.note}
          onChange={(e) => {
            onDraft({ ...draft, note: e.target.value });
          }}
        />
      </label>
      <label className="field">
        Тема
        <select
          value={draft.topicId}
          onChange={(e) => {
            onDraft({ ...draft, topicId: e.target.value });
          }}
        >
          <option value="">Только в банк слов</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <div className="row end">
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            onDraft(null);
          }}
        >
          Отмена
        </button>
        <button
          className="btn small"
          disabled={busy || draft.es.trim() === '' || draft.ru.trim() === ''}
        >
          Сохранить
        </button>
      </div>
    </form>
  );
};
