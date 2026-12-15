/** Sessions, answers and stats (R5–R8; docs/API.md). The rules live in @lvs/domain. */
import {
  type Answer,
  type Bank,
  buildSession,
  materialFor,
  type Day,
  type Grammar,
  type Mode,
  progressKey,
  review,
  type ReviewState,
  type Rng,
  type Session,
  type StatItem,
  statsReport,
  type StatsReport,
  type Tally,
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

/** The whole bank in memory, when it is small enough (it is, by far: about 1,500 items today). */
const loadBank = async (db: Q): Promise<Bank | null> => {
  const words = await db.all<WordRow>(
    `SELECT id, es, ru, note, topic_id AS topicId FROM words LIMIT ${String(BANK_LIMIT)}`,
  );
  const { grammar, verbs } = await loadTasks(db, null);
  return words.length < BANK_LIMIT && grammar.length < BANK_LIMIT && verbs.length < BANK_LIMIT
    ? { words, grammar, verbs }
    : null;
};

export const createSession = async (
  db: Q,
  query: { topics: number[]; mode: Mode; today: Day; size: number },
  rng: Rng,
  userId: number,
  language: Language,
): Promise<Session> => {
  const t = query.topics;
  // Each table is read once and the topics are picked in memory by the domain rule the offline
  // Android app uses too (R20); reading tables twice cost CPU the Worker does not have (2026-12-15).
  const bank = await loadBank(db);
  const material = bank
    ? materialFor(bank, t, query.mode)
    : {
        words: await db.all<Word>(
          `SELECT id, es, ru, note, topic_id AS topicId FROM words WHERE ${inTopics(t.length)}`,
          ...t,
        ),
        ...(await loadTasks(db, t)),
        bank: await db.all<Word>(
          `SELECT id, es, ru, note, topic_id AS topicId FROM words LIMIT ${String(BANK_LIMIT)}`,
        ),
      };
  return buildSession({
    ...material,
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
  batchId?: string,
): Promise<{ duplicate: boolean }> => {
  // A batch the Android app sent before (its reply lost on a bad connection) counts once (R20).
  if (batchId) {
    const seen = await db.first(
      'SELECT 1 AS yes FROM answer_batches WHERE user_id = ? AND id = ?',
      userId,
      batchId,
    );
    if (seen) return { duplicate: true };
  }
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
  if (batchId)
    stmts.push(db.stmt('INSERT INTO answer_batches (user_id, id) VALUES (?, ?)', userId, batchId));
  await db.batch(stmts);
  return { duplicate: false };
};

const tally = async (db: Q, userId: number, day?: Day): Promise<Tally> => {
  const r = await db.first<{ n: number; ok: number | null }>(
    `SELECT COUNT(*) AS n, SUM(correct) AS ok FROM answers WHERE user_id = ?${day ? ' AND answered_on = ?' : ''}`,
    ...(day ? [userId, day] : [userId]),
  );
  return { answers: r?.n ?? 0, correct: r?.ok ?? 0 };
};

export const getStats = async (db: Q, userId: number, today: Day): Promise<StatsReport> => {
  const items = await db.all<StatItem>(
    `SELECT 'word' AS kind, id, topic_id AS topicId FROM words
     UNION ALL SELECT 'grammar', id, topic_id FROM grammar_items
     UNION ALL SELECT 'verb', id, topic_id FROM verbs`,
  );
  return statsReport({
    topics: await listTopics(db),
    items,
    progress: await loadProgress(db, userId),
    today,
    day: await tally(db, userId, today),
    all: await tally(db, userId),
  });
};

/** One stored progress row, as the offline app keeps it (R20). */
export interface ProgressEntry extends ReviewState {
  key: string;
}

/**
 * What the Android app needs to study offline (R20), only the parts that changed: materials when
 * `materials_version` (bumped by triggers on every change) differs from the device's, the user's
 * progress when their answer count does. `answersByDay` lets the device count any day's answers.
 */
export const getSync = async (
  db: Q,
  userId: number,
  have: { materials: number | null; progress: number | null },
) => {
  const materialsVersion =
    (await db.first<{ value: number }>("SELECT value FROM meta WHERE key = 'materials_version'"))
      ?.value ?? 0;
  const all = await tally(db, userId);
  const progressVersion = all.answers;
  const bank = have.materials === materialsVersion ? null : await loadBank(db);
  const progress =
    have.progress === progressVersion
      ? null
      : [...(await loadProgress(db, userId))].map(([key, st]): ProgressEntry => ({ key, ...st }));
  const byDay = await db.all<{ day: string; n: number; ok: number | null }>(
    `SELECT answered_on AS day, COUNT(*) AS n, SUM(correct) AS ok FROM answers
     WHERE user_id = ? GROUP BY answered_on ORDER BY answered_on DESC LIMIT 60`,
    userId,
  );
  return {
    materialsVersion,
    progressVersion,
    ...(bank ? { materials: { topics: await listTopics(db), ...bank } } : {}),
    ...(progress ? { progress } : {}),
    all,
    answersByDay: Object.fromEntries(
      byDay.map((d) => [d.day, { answers: d.n, correct: d.ok ?? 0 }]),
    ) as Record<string, Tally>,
  };
};
