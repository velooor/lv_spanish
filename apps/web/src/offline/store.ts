/**
 * The Android app's copy of the data for studying offline (R20; docs/ARCHITECTURE.md § Offline).
 * The snapshot is the server's state as of the last sync; the outbox holds answer batches not yet
 * confirmed by the server. What the learner sees is the snapshot with the outbox replayed over it,
 * so an answer counts at once, offline too, and nothing is lost when a sync replaces the snapshot.
 */
import {
  type Answer,
  type Day,
  type Grammar,
  progressKey,
  type ProgressMap,
  review,
  type ReviewState,
  type Tally,
  type Verb,
  type Word,
} from '@lvs/domain';
import type { ProgressEntry, Topic } from '../api.ts';
import type { Platform } from '../platform.ts';

export interface Snapshot {
  /** Whose copy it is: another account's is downloaded afresh. */
  userId: number;
  materialsVersion: number;
  progressVersion: number;
  /** ISO time of the last successful sync. */
  syncedAt: string;
  topics: Topic[];
  words: Word[];
  grammar: Grammar[];
  verbs: Verb[];
  progress: ProgressEntry[];
  all: Tally;
  answersByDay: Record<string, Tally>;
}

/** Answers of one exercise step, kept until the server confirms them. */
export interface Batch {
  /** Random; the server counts a batch with a known id once. */
  id: string;
  /** Sent only under this account (R20: never under another one). */
  userId: number;
  today: Day;
  answers: Answer[];
}

export const SNAPSHOT_KEY = 'lvs.offline.snapshot';
export const OUTBOX_KEY = 'lvs.offline.outbox';

type Store = Platform['store'];

/** The stored JSON, or null when there is none or it does not parse (never throws). */
const read = (store: Store, key: string): unknown => {
  const raw = store.get(key);
  if (raw === null || raw === '') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const loadSnapshot = (store: Store) => read(store, SNAPSHOT_KEY) as Snapshot | null;
export const saveSnapshot = (store: Store, s: Snapshot) => {
  store.set(SNAPSHOT_KEY, JSON.stringify(s));
};
export const loadOutbox = (store: Store): Batch[] =>
  (read(store, OUTBOX_KEY) as Batch[] | null) ?? [];
export const saveOutbox = (store: Store, batches: Batch[]) => {
  store.set(OUTBOX_KEY, JSON.stringify(batches));
};

let made = 0;
/**
 * A batch id the server accepts (`[\w-]{8,64}`), unique on this device: a random UUID where the
 * WebView has one, and a counter, so two batches in the same millisecond never share an id (a
 * shared id would make the server count the second batch as a resend and drop it).
 */
export const newBatchId = (rng: () => number = Math.random): string => {
  made++;
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.floor(rng() * 2 ** 48).toString(36);
  return `b-${Date.now().toString(36)}-${made.toString(36)}-${random}`;
};

/** The learner's progress: the server's, then every unsent answer in order (as the server will). */
export const progressView = (snapshot: Snapshot, outbox: readonly Batch[]): ProgressMap => {
  const map = new Map<string, ReviewState>(
    snapshot.progress.map(({ key, ...state }) => [key, state]),
  );
  for (const b of outbox)
    if (b.userId === snapshot.userId)
      for (const a of b.answers) {
        const key = progressKey(a.kind, a.itemId, a.direction);
        map.set(key, review(map.get(key), a.correct, b.today));
      }
  return map;
};

const add = (t: Tally, answers: readonly Answer[]): Tally => ({
  answers: t.answers + answers.length,
  correct: t.correct + answers.filter((a) => a.correct).length,
});

/** Answers on `day` and in all, the server's counts plus the unsent ones. */
export const tallyView = (
  snapshot: Snapshot,
  outbox: readonly Batch[],
  day: Day,
): { day: Tally; all: Tally } => {
  const mine = outbox.filter((b) => b.userId === snapshot.userId);
  return {
    day: mine
      .filter((b) => b.today === day)
      .reduce(
        (t, b) => add(t, b.answers),
        snapshot.answersByDay[day] ?? { answers: 0, correct: 0 },
      ),
    all: mine.reduce((t, b) => add(t, b.answers), snapshot.all),
  };
};
