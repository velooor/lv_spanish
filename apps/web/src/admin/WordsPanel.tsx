/**
 * Words of a topic (or of the bank without a topic): one «Тема» list picks both what is shown and
 * where «Добавить слово» puts a word (user, 2026-12-16); browse, add, edit, move, delete (R4, R14).
 */
import { WORD_TYPES, type WordType } from '@lvs/domain';
import { useState } from 'react';
import { type Topic, useApi, type WordInput, type WordRow } from '../api.ts';
import { useAsync } from '../useAsync.ts';
import { useAction } from './useAction.ts';
import { useLanguage } from '../instance.ts';

type Scope = number | 'none';

export const WORD_TYPE_LABELS: Record<WordType, string> = {
  noun: 'существительное',
  verb: 'глагол',
  adjective: 'прилагательное',
  adverb: 'наречие',
  pronoun: 'местоимение',
  number: 'числительное',
  phrase: 'выражение',
  other: 'другое',
};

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
        Тема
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
      <AddWord topicId={current === 'none' ? null : current} onSaved={changed} />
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

const EMPTY: Draft = { es: '', ru: '', note: '', type: '', topicId: '' };

/** One word by hand, into the topic chosen above (R4); the list shows it at once. */
const AddWord = ({ topicId, onSaved }: { topicId: number | null; onSaved: () => void }) => {
  const api = useApi();
  const language = useLanguage();
  const { busy, run } = useAction();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  return (
    <form
      className="add-word"
      aria-label="Добавить слово"
      onSubmit={(e) => {
        e.preventDefault();
        const word = toInput({ ...draft, topicId: topicId === null ? '' : String(topicId) });
        void run(() => api.createWord(word), `Добавлено: ${word.es}`).then((ok) => {
          if (!ok) return;
          setDraft(EMPTY);
          onSaved();
        });
      }}
    >
      <WordFields draft={draft} onDraft={setDraft} lang={language.code} />
      <div className="row end">
        <button className="btn" disabled={busy || draft.es.trim() === '' || draft.ru.trim() === ''}>
          Добавить слово
        </button>
      </div>
    </form>
  );
};

const toInput = (d: Draft): WordInput => {
  const note = d.note.trim();
  return {
    es: d.es.trim(),
    ru: d.ru.trim(),
    topicId: d.topicId === '' ? null : Number(d.topicId),
    ...(note ? { note } : {}),
    ...(d.type ? { type: d.type } : {}),
  };
};

/** The learned word, its translation, note and type: shared by «Добавить» and «Изменить». */
const WordFields = ({
  draft,
  onDraft,
  lang,
}: {
  draft: Draft;
  onDraft: (d: Draft) => void;
  lang: string;
}) => (
  <>
    <label className="field">
      Слово
      <input
        value={draft.es}
        lang={lang}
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
      Заметка (необязательно)
      <input
        value={draft.note}
        onChange={(e) => {
          onDraft({ ...draft, note: e.target.value });
        }}
      />
    </label>
    <label className="field">
      Часть речи
      <select
        value={draft.type}
        onChange={(e) => {
          onDraft({ ...draft, type: e.target.value as WordType | '' });
        }}
      >
        <option value="">Не указана</option>
        {WORD_TYPES.map((t) => (
          <option key={t} value={t}>
            {WORD_TYPE_LABELS[t]}
          </option>
        ))}
      </select>
    </label>
  </>
);

interface RowProps {
  word: WordRow;
  topics: Topic[];
  onChange: () => void;
}

const WordRowView = ({ word: w, topics, onChange }: RowProps) => {
  const api = useApi();
  const language = useLanguage();
  const { busy, run } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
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
        {w.type && <span className="muted meta">{WORD_TYPE_LABELS[w.type]}</span>}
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
            type: w.type ?? '',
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
  type: WordType | '';
  topicId: string;
}

interface FormProps {
  draft: Draft;
  topics: Topic[];
  busy: boolean;
  onDraft: (d: Draft | null) => void;
  onSave: (w: WordInput) => void;
}

const WordForm = ({ draft, topics, busy, onDraft, onSave }: FormProps) => {
  const language = useLanguage();
  return (
    <form
      className="grow"
      aria-label="Изменить слово"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(toInput(draft));
      }}
    >
      <WordFields draft={draft} onDraft={onDraft} lang={language.code} />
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
