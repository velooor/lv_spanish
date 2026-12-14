/** AI prompts per kind: edit, save, copy prompt / schema / both (R3). */
import type { Kind } from '@lvs/domain';
import { useEffect, useState } from 'react';
import { useApi } from '../api.ts';
import { usePlatform } from '../platform.ts';
import { useToast } from '../toast.tsx';
import { useAsync } from '../useAsync.ts';
import { KindPills } from './KindPills.tsx';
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
    async () => ({ prompts: await api.prompts(), schemas: await api.schemas() }),
    [],
  );
  const [kind, setKind] = useState<Kind>('words');
  const [text, setText] = useState('');
  const saved = data?.prompts.find((p) => p.kind === kind)?.text ?? '';
  const schema = data?.schemas.find((s) => s.kind === kind)?.json ?? '';
  useEffect(() => {
    setText(saved);
  }, [saved]);

  const copy = async (value: string, what: string) => {
    await platform.copy(value);
    toast(`${what} скопирован`);
  };
  if (error) return <p className="error">Не удалось загрузить промпты: {error}</p>;
  return (
    <section className="panel" aria-labelledby="prompts-h">
      <h2 id="prompts-h">Промпты для ИИ</h2>
      <KindPills kind={kind} onChange={setKind} label="Промпт для" />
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
            void run(() => api.savePrompt(kind, text), 'Промпт сохранён').then((ok) => {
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
