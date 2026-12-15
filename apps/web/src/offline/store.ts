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
  /** Sent at least once: its id may already be on the server, so it is never merged again. */
  tried?: boolean;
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

const add = (t: Tally | undefined, answers: readonly Answer[]): Tally => ({
  answers: (t?.answers ?? 0) + answers.length,
  correct: (t?.correct ?? 0) + answers.filter((a) => a.correct).length,
});

/**
 * The copy after one more batch, by the server's own rule (`review` on the batch's day, the
 * counts on that day): used to show unsent answers, and to take in a confirmed batch without
 * downloading the progress again (its version is the answer count, so it moves by the batch).
 */
export const applyBatch = (snapshot: Snapshot, batch: Batch): Snapshot => {
  if (batch.userId !== snapshot.userId) return snapshot;
  const map = new Map<string, ReviewState>(
    snapshot.progress.map(({ key, ...state }) => [key, state]),
  );
  for (const a of batch.answers) {
    const key = progressKey(a.kind, a.itemId, a.direction);
    map.set(key, review(map.get(key), a.correct, batch.today));
  }
  return {
    ...snapshot,
    progressVersion: snapshot.progressVersion + batch.answers.length,
    progress: [...map].map(([key, state]) => ({ key, ...state })),
    all: add(snapshot.all, batch.answers),
    answersByDay: {
      ...snapshot.answersByDay,
      [batch.today]: add(snapshot.answersByDay[batch.today], batch.answers),
    },
  };
};

/** What the learner sees: the server's state with every unsent answer applied in order. */
export const replay = (snapshot: Snapshot, outbox: readonly Batch[]): Snapshot =>
  outbox.reduce(applyBatch, snapshot);

export const progressMap = (snapshot: Snapshot): ProgressMap =>
  new Map(snapshot.progress.map(({ key, ...state }) => [key, state]));

export const tallyOn = (snapshot: Snapshot, day: Day): Tally =>
  snapshot.answersByDay[day] ?? { answers: 0, correct: 0 };

/** The server takes at most this many answers in one request (docs/API.md). */
export const MAX_PER_REQUEST = 100;

/**
 * Batches never sent yet, of the same account and day, joined into one (up to the server's limit),
 * so a run of answers goes in one request. A batch already tried keeps its id: the server may
 * have applied it, and only that id makes a resend count once.
 */
export const compact = (outbox: readonly Batch[], newId: () => string): Batch[] =>
  outbox.reduce<Batch[]>((out, b) => {
    const last = out.at(-1);
    if (
      last &&
      !last.tried &&
      !b.tried &&
      last.userId === b.userId &&
      last.today === b.today &&
      last.answers.length + b.answers.length <= MAX_PER_REQUEST
    )
      return [
        ...out.slice(0, -1),
        { ...last, id: newId(), answers: [...last.answers, ...b.answers] },
      ];
    return [...out, b];
  }, []);
