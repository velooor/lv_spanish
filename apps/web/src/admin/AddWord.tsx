/** One word by hand, to the bank only or to a topic (R4). */
import { useState } from 'react';
import { type Topic, useApi } from '../api.ts';
import { useAction } from './useAction.ts';
import { useLanguage } from '../instance.ts';

export const AddWord = ({ topics, onSaved }: { topics: Topic[]; onSaved: () => void }) => {
  const api = useApi();
  const language = useLanguage();
  const { busy, run } = useAction();
  const [es, setEs] = useState('');
  const [ru, setRu] = useState('');
  const [note, setNote] = useState('');
  const [topicId, setTopicId] = useState('');
  return (
    <section className="panel" aria-labelledby="word-h">
      <h2 id="word-h">Добавить слово</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const word = {
            es: es.trim(),
            ru: ru.trim(),
            topicId: topicId === '' ? null : Number(topicId),
            ...(note.trim() ? { note: note.trim() } : {}),
          };
          void run(() => api.createWord(word), `Добавлено: ${word.es}`).then((ok) => {
            if (!ok) return;
            setEs('');
            setRu('');
            setNote('');
            onSaved();
          });
        }}
      >
        <label className="field">
          По-испански
          <input
            value={es}
            lang={language.code}
            onChange={(e) => {
              setEs(e.target.value);
            }}
            placeholder="el libro"
          />
        </label>
        <label className="field">
          Перевод
          <input
            value={ru}
            onChange={(e) => {
              setRu(e.target.value);
            }}
            placeholder="книга"
          />
        </label>
        <label className="field">
          Заметка (необязательно)
          <input
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
            }}
            placeholder="мн. ч. los libros"
          />
        </label>
        <label className="field">
          Куда
          <select
            value={topicId}
            onChange={(e) => {
              setTopicId(e.target.value);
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
          <button className="btn" disabled={busy || es.trim() === '' || ru.trim() === ''}>
            Добавить слово
          </button>
        </div>
      </form>
    </section>
  );
};
