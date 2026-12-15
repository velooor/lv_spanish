/** Topics, words, imports, prompts and schemas (R1–R4; docs/API.md). */
import {
  dupKey,
  type GrammarItem,
  importFileSchema,
  itemLabel,
  type Kind,
  KINDS,
  defaultPrompts,
  jsonSchemaFor,
  type Language,
  type VerbItem,
  type WordItem,
  previousPrompts,
  toIssues,
} from '@lvs/domain';
import { HttpError } from './errors.ts';
import type { D1Statement, Q } from './db.ts';

export interface TopicRow {
  id: number;
  title: string;
  position: number;
  words: number;
  grammar: number;
  verbs: number;
}

export const listTopics = (db: Q) =>
  db.all<TopicRow>(
    `SELECT t.id, t.title, t.position,
       (SELECT COUNT(*) FROM words w WHERE w.topic_id = t.id) AS words,
       (SELECT COUNT(*) FROM grammar_items g WHERE g.topic_id = t.id) AS grammar,
       (SELECT COUNT(*) FROM verbs v WHERE v.topic_id = t.id) AS verbs
     FROM topics t ORDER BY t.position, t.id`,
  );

const getTopic = async (db: Q, id: number): Promise<TopicRow> => {
  const t = (await listTopics(db)).find((x) => x.id === id);
  if (!t) throw new HttpError(404, `Topic ${String(id)} not found`);
  return t;
};

export const createTopic = async (db: Q, title: string): Promise<TopicRow> => {
  const { last_row_id } = await db.run(
    'INSERT INTO topics (title, position) VALUES (?, (SELECT COALESCE(MAX(position) + 1, 0) FROM topics))',
    title,
  );
  return getTopic(db, last_row_id);
};

export const updateTopic = async (
  db: Q,
  id: number,
  patch: { title?: string | undefined; position?: number | undefined },
): Promise<TopicRow> => {
  await getTopic(db, id);
  if (patch.title !== undefined)
    await db.run('UPDATE topics SET title = ? WHERE id = ?', patch.title, id);
  if (patch.position !== undefined) {
    const ids = (await listTopics(db)).map((t) => t.id).filter((x) => x !== id);
    ids.splice(Math.min(patch.position, ids.length), 0, id);
    await db.batch(ids.map((x, i) => db.stmt('UPDATE topics SET position = ? WHERE id = ?', i, x)));
  }
  return getTopic(db, id);
};

/** Items keep living in the bank without a topic. */
export const deleteTopic = async (db: Q, id: number): Promise<void> => {
  await getTopic(db, id);
  await db.batch([
    db.stmt('UPDATE words SET topic_id = NULL WHERE topic_id = ?', id),
    db.stmt('UPDATE grammar_items SET topic_id = NULL WHERE topic_id = ?', id),
    db.stmt('UPDATE verbs SET topic_id = NULL WHERE topic_id = ?', id),
    db.stmt('DELETE FROM topics WHERE id = ?', id),
  ]);
};

export interface WordRow {
  id: number;
  es: string;
  ru: string;
  note: string | null;
  topicId: number | null;
}
const WORD_COLS = 'id, es, ru, note, topic_id AS topicId';

export const listWords = (db: Q, topic?: string) => {
  if (topic === undefined) return db.all<WordRow>(`SELECT ${WORD_COLS} FROM words ORDER BY es`);
  if (topic === 'none')
    return db.all<WordRow>(`SELECT ${WORD_COLS} FROM words WHERE topic_id IS NULL ORDER BY es`);
  return db.all<WordRow>(
    `SELECT ${WORD_COLS} FROM words WHERE topic_id = ? ORDER BY es`,
    Number(topic),
  );
};

/** Whether the bank already has this word, ignoring case and extra spaces (domain `dupKey`). */
const wordExists = async (db: Q, es: string, ru: string, except?: number): Promise<boolean> => {
  const key = dupKey(es, ru);
  const rows = await db.all<{ id: number; es: string; ru: string }>('SELECT id, es, ru FROM words');
  return rows.some((r) => r.id !== except && dupKey(r.es, r.ru) === key);
};

export const createWord = async (
  db: Q,
  w: { es: string; ru: string; note?: string | undefined; topicId?: number | null | undefined },
): Promise<WordRow> => {
  if (w.topicId != null) await getTopic(db, w.topicId);
  if (await wordExists(db, w.es, w.ru))
    throw new HttpError(409, `"${w.es} — ${w.ru}" is already in the bank`);
  const { last_row_id } = await db.run(
    'INSERT INTO words (es, ru, note, topic_id) VALUES (?, ?, ?, ?)',
    w.es,
    w.ru,
    w.note ?? null,
    w.topicId ?? null,
  );
  const row = await db.first<WordRow>(`SELECT ${WORD_COLS} FROM words WHERE id = ?`, last_row_id);
  if (!row) throw new HttpError(500, 'Word not saved');
  return row;
};

export const updateWord = async (
  db: Q,
  id: number,
  w: { es: string; ru: string; note?: string | undefined; topicId: number | null },
): Promise<WordRow> => {
  if (!(await db.first('SELECT id FROM words WHERE id = ?', id)))
    throw new HttpError(404, `Word ${String(id)} not found`);
  if (w.topicId !== null) await getTopic(db, w.topicId);
  if (await wordExists(db, w.es, w.ru, id))
    throw new HttpError(409, `"${w.es} — ${w.ru}" is already in the bank`);
  await db.run(
    'UPDATE words SET es = ?, ru = ?, note = ?, topic_id = ? WHERE id = ?',
    w.es,
    w.ru,
    w.note ?? null,
    w.topicId,
    id,
  );
  const row = await db.first<WordRow>(`SELECT ${WORD_COLS} FROM words WHERE id = ?`, id);
  if (!row) throw new HttpError(500, 'Word not saved');
  return row;
};

export const deleteWord = async (db: Q, id: number): Promise<void> => {
  await db.batch([
    db.stmt("DELETE FROM progress WHERE kind = 'word' AND item_id = ?", id),
    db.stmt('DELETE FROM words WHERE id = ?', id),
  ]);
};

type AnyItem = WordItem | GrammarItem | VerbItem;

const IMPORTS: Record<
  Kind,
  {
    /** The key fields of every stored item, in the order of `key`. */
    stored: string;
    key: (i: AnyItem) => string[];
    insert: (db: Q, i: AnyItem, topic: number, lang: Language) => D1Statement;
  }
> = {
  words: {
    stored: 'SELECT es AS a, ru AS b FROM words',
    key: (i) => [(i as WordItem).es, (i as WordItem).ru],
    insert: (db, i, t) => {
      const w = i as WordItem;
      return db.stmt(
        'INSERT INTO words (es, ru, note, topic_id) VALUES (?, ?, ?, ?)',
        w.es,
        w.ru,
        w.note ?? null,
        t,
      );
    },
  },
  grammar: {
    stored: 'SELECT sentence AS a, answer AS b FROM grammar_items',
    key: (i) => [(i as GrammarItem).sentence, (i as GrammarItem).answer],
    insert: (db, i, t) => {
      const g = i as GrammarItem;
      return db.stmt(
        'INSERT INTO grammar_items (topic_id, sentence, answer, options, hint, explanation) VALUES (?, ?, ?, ?, ?, ?)',
        t,
        g.sentence,
        g.answer,
        JSON.stringify(g.wrong),
        g.hint ?? null,
        g.explanation ?? null,
      );
    },
  },
  verbs: {
    stored: 'SELECT infinitive AS a, tense AS b FROM verbs',
    key: (i) => [(i as VerbItem).infinitive, (i as VerbItem).tense],
    insert: (db, i, t, lang) => {
      const v = i as VerbItem;
      return db.stmt(
        'INSERT INTO verbs (topic_id, infinitive, ru, tense, forms) VALUES (?, ?, ?, ?, ?)',
        t,
        v.infinitive,
        v.ru,
        v.tense,
        JSON.stringify(lang.persons.map((p) => v.forms[p])),
      );
    },
  },
};

export interface ImportResult {
  added: number;
  items: string[];
  duplicates: string[];
}

/** Validate, skip duplicates (in the bank or repeated in the paste), then save unless dryRun. */
export const importItems = async (
  db: Q,
  kind: Kind,
  body: { topicId: number; items: unknown[]; dryRun?: boolean | undefined },
  lang: Language,
): Promise<ImportResult> => {
  await getTopic(db, body.topicId);
  const parsed = importFileSchema(kind, lang).safeParse({ items: body.items });
  if (!parsed.success)
    throw new HttpError(400, 'The JSON does not match the schema', toIssues(parsed.error));
  const spec = IMPORTS[kind];
  // Already in the bank or repeated in the paste, ignoring case and extra spaces (domain dupKey).
  const seen = new Set(
    (await db.all<{ a: string; b: string }>(spec.stored)).map((r) => dupKey(r.a, r.b)),
  );
  const fresh: AnyItem[] = [];
  const duplicates: string[] = [];
  for (const item of parsed.data.items as AnyItem[]) {
    const k = dupKey(...spec.key(item));
    if (seen.has(k)) duplicates.push(itemLabel(kind, item));
    else fresh.push(item);
    seen.add(k);
  }
  if (body.dryRun !== true)
    await db.batch(fresh.map((i) => spec.insert(db, i, body.topicId, lang)));
  return { added: fresh.length, items: fresh.map((i) => itemLabel(kind, i)), duplicates };
};

export const isKind = (s: string): s is Kind => (KINDS as readonly string[]).includes(s);

/**
 * Missing prompts are seeded from the domain defaults, and an untouched earlier default is upgraded
 * to the current one; learner edits are kept.
 */
export const listPrompts = async (db: Q, lang: Language) => {
  const defaults = defaultPrompts(lang);
  await db.batch(
    KINDS.flatMap((k) => [
      db.stmt('INSERT OR IGNORE INTO prompts (kind, text) VALUES (?, ?)', k, defaults[k]),
      ...previousPrompts(lang)[k].map((old) =>
        db.stmt(
          "UPDATE prompts SET text = ?, updated_at = datetime('now') WHERE kind = ? AND text = ?",
          defaults[k],
          k,
          old,
        ),
      ),
    ]),
  );
  return db.all<{ kind: Kind; text: string; updatedAt: string }>(
    'SELECT kind, text, updated_at AS updatedAt FROM prompts ORDER BY kind',
  );
};

export const savePrompt = async (db: Q, kind: Kind, text: string, lang: Language) => {
  await db.run(
    `INSERT INTO prompts (kind, text, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(kind) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`,
    kind,
    text,
  );
  return (await listPrompts(db, lang)).find((p) => p.kind === kind);
};

/** The stored copy is rewritten whenever the code's schema differs (R3). */
export const listSchemas = async (db: Q, lang: Language) => {
  const stored = new Map(
    (await db.all<{ kind: Kind; json: string }>('SELECT kind, json FROM schemas')).map((r) => [
      r.kind,
      r.json,
    ]),
  );
  const stale = KINDS.filter((k) => stored.get(k) !== jsonSchemaFor(k, lang));
  await db.batch(
    stale.map((k) =>
      db.stmt(
        'INSERT OR REPLACE INTO schemas (kind, json) VALUES (?, ?)',
        k,
        jsonSchemaFor(k, lang),
      ),
    ),
  );
  return db.all<{ kind: Kind; json: string }>('SELECT kind, json FROM schemas ORDER BY kind');
};
