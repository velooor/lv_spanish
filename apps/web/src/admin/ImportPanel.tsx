/** Paste the AI's one JSON (words, grammar, verbs) → check → preview (duplicates skipped) → save (R2). */
import { type Issue, type Kind, KINDS, type Language, parseImport, SPANISH } from '@lvs/domain';
import { useState } from 'react';
import {
  type Api,
  ApiError,
  type ImportFile,
  type ImportResult,
  type Topic,
  useApi,
} from '../api.ts';
import { useLanguage } from '../instance.ts';
import { useAction } from './useAction.ts';

export const KIND_LABELS: Record<Kind, string> = {
  words: 'Слова',
  grammar: 'Грамматика',
  verbs: 'Глаголы',
};

type Checked = { issues: Issue[] } | { file: ImportFile; result: ImportResult };

/** Schema check on the device first (instant, field-level), then a dry run for duplicates. */
export const checkImport = async (
  api: Api,
  topic: number,
  text: string,
  lang: Language = SPANISH,
): Promise<Checked> => {
  const parsed = parseImport(text, lang);
  if (!parsed.ok) return { issues: parsed.issues };
  // The server checks the sections again against the same schema, so it gets them as pasted (a
  // Polish word is "pl" there; parsing renames it).
  const data = JSON.parse(text) as ImportFile;
  const file: ImportFile = Object.fromEntries(
    KINDS.flatMap((k) => (data[k] === undefined ? [] : [[k, data[k]]])),
  );
  try {
    return { file, result: await api.importItems(topic, file, true) };
  } catch (e) {
    return {
      issues:
        e instanceof ApiError && e.issues.length > 0
          ? e.issues
          : [{ path: '', message: String(e) }],
    };
  }
};

const total = (r: ImportResult) => KINDS.reduce((n, k) => n + r.added[k], 0);

export const ImportPanel = ({ topics, onSaved }: { topics: Topic[]; onSaved: () => void }) => {
  const api = useApi();
  const language = useLanguage();
  const { busy, run } = useAction();
  const [topicId, setTopicId] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [issues, setIssues] = useState<Issue[]>([]);
  const [preview, setPreview] = useState<{ file: ImportFile; result: ImportResult } | null>(null);
  const topic = topicId ?? topics[0]?.id;
  const reset = () => {
    setIssues([]);
    setPreview(null);
  };

  const check = async () => {
    reset();
    if (topic === undefined) return;
    const r = await checkImport(api, topic, text, language);
    if ('issues' in r) setIssues(r.issues);
    else setPreview(r);
  };
  const save = async () => {
    if (!preview || topic === undefined) return;
    const ok = await run(
      () => api.importItems(topic, preview.file, false),
      `Добавлено: ${String(total(preview.result))}`,
    );
    if (ok) {
      setText('');
      reset();
      onSaved();
    }
  };

  if (topics.length === 0) return <NoTopics />;
  return (
    <section className="panel" aria-labelledby="import-h">
      <h2 id="import-h">Импорт JSON</h2>
      <label className="field">
        Тема
        <select
          value={topic}
          onChange={(e) => {
            setTopicId(Number(e.target.value));
            reset();
          }}
        >
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        JSON от ИИ (слова, грамматика и глаголы)
        <textarea
          value={text}
          spellCheck={false}
          placeholder='{ "words": [ … ], "grammar": [ … ], "verbs": [ … ] }'
          onChange={(e) => {
            setText(e.target.value);
            reset();
          }}
        />
      </label>
      <IssueList issues={issues} />
      {preview && <Preview result={preview.result} />}
      <div className="row end">
        <button
          type="button"
          className="btn ghost"
          disabled={busy || text.trim() === ''}
          onClick={() => void check()}
        >
          Проверить
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy || !preview || total(preview.result) === 0}
          onClick={() => void save()}
        >
          Сохранить {preview ? total(preview.result) : ''}
        </button>
      </div>
    </section>
  );
};

const Preview = ({ result }: { result: ImportResult }) => {
  const language = useLanguage();
  return (
    <div aria-label="Предпросмотр">
      <p>
        Будет добавлено: <b>{total(result)}</b>
        {' ('}
        {KINDS.map((k) => `${KIND_LABELS[k].toLowerCase()}: ${String(result.added[k])}`).join(', ')}
        {')'}
        {result.duplicates.length > 0 && (
          <span className="muted"> · уже есть, пропущу: {result.duplicates.length}</span>
        )}
      </p>
      <ul className="list">
        {result.items.slice(0, 50).map((l) => (
          <li key={l} lang={language.code}>
            {l}
          </li>
        ))}
        {result.duplicates.slice(0, 20).map((l) => (
          <li key={`dup:${l}`} className="muted" lang={language.code}>
            {l} — повтор
          </li>
        ))}
      </ul>
    </div>
  );
};

export const IssueList = ({ issues }: { issues: Issue[] }) =>
  issues.length === 0 ? null : (
    <ul className="issues" aria-label="Ошибки">
      {issues.slice(0, 20).map((i) => (
        <li key={`${i.path}:${i.message}`}>
          {i.path && <b>{i.path}: </b>}
          {i.message}
        </li>
      ))}
    </ul>
  );

const NoTopics = () => (
  <section className="panel">
    <h2>Импорт JSON</h2>
    <p className="muted">Сначала добавьте тему.</p>
  </section>
);
