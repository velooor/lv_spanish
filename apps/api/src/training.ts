/** Sessions, answers and stats (R5–R8; docs/API.md). The rules live in @lvs/domain. */
import {
  type Answer,
  buildSession,
  computeStats,
  type Day,
  type Grammar,
  type Mode,
  progressKey,
  review,
  type ReviewState,
  type Rng,
  type Session,
  type StatItem,
  type Language,
  type Verb,
  type Word,
} from '@lvs/domain';
import { placeholders, type Q } from './db.ts';
import { listTopics, type WordRow } from './content.ts';

interface ProgressRow extends ReviewState {
  kind: string;
  itemId: number;
  direction: string;
}

const PROGRESS_COLS =
  'kind, item_id AS itemId, direction, box, due_on AS dueOn, lapses, correct, wrong, last_seen AS lastSeen';

const toState = (r: ProgressRow): ReviewState => ({
  box: r.box,
  dueOn: r.dueOn,
  lapses: r.lapses,
  correct: r.correct,
  wrong: r.wrong,
  lastSeen: r.lastSeen,
});

/** One learner's progress (R17: progress is per user). */
const loadProgress = async (db: Q, userId: number): Promise<Map<string, ReviewState>> =>
  new Map(
    (
      await db.all<ProgressRow>(`SELECT ${PROGRESS_COLS} FROM progress WHERE user_id = ?`, userId)
    ).map((r) => [progressKey(r.kind as Answer['kind'], r.itemId, r.direction), toState(r)]),
  );

interface GrammarRow {
  id: number;
  topicId: number | null;
  sentence: string;
  answer: string;
  options: string;
  hint: string | null;
  explanation: string | null;
}
interface VerbRow {
  id: number;
  topicId: number | null;
  infinitive: string;
  ru: string;
  tense: string;
  forms: string;
}

const inTopics = (n: number) => `topic_id IN (${placeholders(n)})`;

const GRAMMAR_COLS = 'id, topic_id AS topicId, sentence, answer, options, hint, explanation';
const VERB_COLS = 'id, topic_id AS topicId, infinitive, ru, tense, forms';

/** Grammar items and verbs of the given topics, or of the whole bank when `topics` is null. */
/** The most rows read from one table for the whole bank. */
const BANK_LIMIT = 5000;

const loadTasks = async (db: Q, topics: number[] | null) => {
  const where = topics ? ` WHERE ${inTopics(topics.length)}` : ` LIMIT ${String(BANK_LIMIT)}`;
  const args = topics ?? [];
  const grammar = (
    await db.all<GrammarRow>(`SELECT ${GRAMMAR_COLS} FROM grammar_items${where}`, ...args)
  ).map(({ options, ...g }): Grammar => ({ ...g, wrong: JSON.parse(options) as string[] }));
  const verbs = (await db.all<VerbRow>(`SELECT ${VERB_COLS} FROM verbs${where}`, ...args)).map(
    (v): Verb => ({ ...v, tense: v.tense, forms: JSON.parse(v.forms) as string[] }),
  );
  return { grammar, verbs };
};

export const createSession = async (
  db: Q,
  query: { topics: number[]; mode: Mode; today: Day; size: number },
  rng: Rng,
  userId: number,
  language: Language,
): Promise<Session> => {
  const t = query.topics;
  // Each table is read once and the topics are picked in memory: reading the bank twice (and, in
  // Mixed, every grammar item and verb twice) cost CPU the Worker does not have (2026-12-15).
  const bank = await db.all<WordRow>(
    `SELECT id, es, ru, note, topic_id AS topicId FROM words LIMIT ${String(BANK_LIMIT)}`,
  );
  const inChosen = (x: { topicId: number | null }) => x.topicId !== null && t.includes(x.topicId);
  const words: Word[] =
    bank.length < BANK_LIMIT
      ? bank.filter(inChosen)
      : await db.all<Word>(
          `SELECT id, es, ru, note, topic_id AS topicId FROM words WHERE ${inTopics(t.length)}`,
          ...t,
        );
  // Mixed: a word's related verb and grammar tasks may sit in another topic (R6).
  const related = query.mode === 'mixed' ? await loadTasks(db, null) : undefined;
  const { grammar, verbs } =
    related && related.grammar.length < BANK_LIMIT && related.verbs.length < BANK_LIMIT
      ? { grammar: related.grammar.filter(inChosen), verbs: related.verbs.filter(inChosen) }
      : await loadTasks(db, t);
  return buildSession({
    words,
    grammar,
    verbs,
    bank,
    ...(related ? { related } : {}),
    progress: await loadProgress(db, userId),
    language,
    mode: query.mode,
    today: query.today,
    size: query.size,
    rng,
  });
};

/** Applies `review()` to each answer and logs it; answers to unknown items are ignored. */
export const saveAnswers = async (
  db: Q,
  userId: number,
  today: Day,
  answers: Answer[],
): Promise<void> => {
  const progress = await loadProgress(db, userId);
  const stmts = answers.flatMap((a) => {
    const key = progressKey(a.kind, a.itemId, a.direction);
    const next = review(progress.get(key), a.correct, today);
    progress.set(key, next);
    return [
      db.stmt(
        `INSERT OR REPLACE INTO progress (user_id, kind, item_id, direction, box, due_on, lapses, correct, wrong, last_seen)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        userId,
        a.kind,
        a.itemId,
        a.direction,
        next.box,
        next.dueOn,
        next.lapses,
        next.correct,
        next.wrong,
        next.lastSeen,
      ),
      db.stmt(
        'INSERT INTO answers (user_id, kind, item_id, direction, correct, answered_on) VALUES (?, ?, ?, ?, ?, ?)',
        userId,
        a.kind,
        a.itemId,
        a.direction,
        a.correct ? 1 : 0,
        today,
      ),
    ];
  });
  await db.batch(stmts);
};

export const getStats = async (db: Q, userId: number, today: Day) => {
  const items = await db.all<StatItem>(
    `SELECT 'word' AS kind, id, topic_id AS topicId FROM words
     UNION ALL SELECT 'grammar', id, topic_id FROM grammar_items
     UNION ALL SELECT 'verb', id, topic_id FROM verbs`,
  );
  const { byTopic, total } = computeStats(items, await loadProgress(db, userId), today);
  const day = await db.first<{ n: number; ok: number | null }>(
    'SELECT COUNT(*) AS n, SUM(correct) AS ok FROM answers WHERE user_id = ? AND answered_on = ?',
    userId,
    today,
  );
  const all = await db.first<{ n: number; ok: number | null }>(
    'SELECT COUNT(*) AS n, SUM(correct) AS ok FROM answers WHERE user_id = ?',
    userId,
  );
  const topics = (await listTopics(db)).map((t) => ({
    id: t.id,
    title: t.title,
    ...(byTopic.get(t.id) ?? emptyLike()),
  }));
  const none = byTopic.get(null);
  return {
    topics: none ? [...topics, { id: null, title: 'Без темы', ...none }] : topics,
    total,
    today: { answers: day?.n ?? 0, correct: day?.ok ?? 0 },
    accuracy: all && all.n > 0 ? (all.ok ?? 0) / all.n : null,
  };
};

const emptyLike = () => ({ total: 0, new: 0, learning: 0, known: 0, due: 0, struggling: 0 });
