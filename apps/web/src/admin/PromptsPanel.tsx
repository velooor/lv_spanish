/** The AI prompt (one for words, grammar and verbs): edit, save, copy prompt / schema / both (R3). */
import { useEffect, useState } from 'react';
import { useApi } from '../api.ts';
import { usePlatform } from '../platform.ts';
import { useToast } from '../toast.tsx';
import { useAsync } from '../useAsync.ts';
import { useAction } from './useAction.ts';

/** What "copy prompt + schema" copies. */
export const withSchema = (prompt: string, schema: string) =>
  `${prompt}\n\nJSON Schema:\n${schema}\n`;

export const PromptsPanel = () => {
  const api = useApi();
  const platform = usePlatform();
  const toast = useToast();
  const { busy, run } = useAction();
  const { data, error, reload } = useAsync(
    async () => ({ prompt: await api.prompt(), schema: await api.schema() }),
    [],
  );
  const [text, setText] = useState('');
  const saved = data?.prompt.text ?? '';
  const schema = data?.schema.json ?? '';
  useEffect(() => {
    setText(saved);
  }, [saved]);

  const copy = async (value: string, what: string) => {
    await platform.copy(value);
    toast(`${what} скопирован`);
  };
  if (error) return <p className="error">Не удалось загрузить промпт: {error}</p>;
  return (
    <section className="panel" aria-labelledby="prompts-h">
      <h2 id="prompts-h">Промпт для ИИ</h2>
      <p className="muted">
        Один промпт на слова, грамматику и глаголы: ИИ вернёт один JSON для импорта.
      </p>
      <label className="field">
        Текст промпта
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          disabled={!data}
        />
      </label>
      <div className="row">
        <button
          type="button"
          className="btn ghost small"
          disabled={!data}
          onClick={() => void copy(text, 'Промпт')}
        >
          Копировать промпт
        </button>
        <button
          type="button"
          className="btn ghost small"
          disabled={!data}
          onClick={() => void copy(schema, 'JSON Schema')}
        >
          Копировать схему
        </button>
        <button
          type="button"
          className="btn small"
          disabled={!data}
          onClick={() => void copy(withSchema(text, schema), 'Промпт со схемой')}
        >
          Копировать промпт + схему
        </button>
      </div>
      <div className="row end" style={{ marginTop: '0.75rem' }}>
        <button
          type="button"
          className="btn"
          disabled={busy || text === saved || text.trim() === ''}
          onClick={() =>
            void run(() => api.savePrompt(text), 'Промпт сохранён').then((ok) => {
              if (ok) reload();
            })
          }
        >
          Сохранить промпт
        </button>
      </div>
    </section>
  );
};
