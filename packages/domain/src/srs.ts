/** Spaced repetition (R7, docs/ARCHITECTURE.md § Spaced repetition). */
import { addDays, type Day } from './dates.ts';

/** Days to wait after reaching box 0…6. */
export const INTERVALS = [0, 1, 2, 4, 8, 16, 32] as const;
export const MAX_BOX = INTERVALS.length - 1;
/** Lapses from which an item counts as struggling (R8). */
export const STRUGGLING_LAPSES = 3;

export interface ReviewState {
  box: number;
  dueOn: Day;
  lapses: number;
  correct: number;
  wrong: number;
  lastSeen: Day;
}

export const isDue = (state: ReviewState | undefined, today: Day): boolean =>
  state === undefined || state.dueOn <= today;

export const review = (
  state: ReviewState | undefined,
  correct: boolean,
  today: Day,
): ReviewState => {
  const s: ReviewState = state ?? {
    box: 0,
    dueOn: today,
    lapses: 0,
    correct: 0,
    wrong: 0,
    lastSeen: today,
  };
  if (!correct)
    return {
      ...s,
      box: 0,
      dueOn: today,
      lapses: s.lapses + 1,
      wrong: s.wrong + 1,
      lastSeen: today,
    };
  if (!isDue(state, today)) return { ...s, correct: s.correct + 1, lastSeen: today };
  const box = Math.min(s.box + 1, MAX_BOX);
  return {
    ...s,
    box,
    dueOn: addDays(today, INTERVALS[box] ?? 0),
    correct: s.correct + 1,
    lastSeen: today,
  };
};

/**
 * Sort key, smaller first: due items before new ones, then more lapses, lower box and
 * older due day. Not-due items come last, soonest due first (practice).
 */
export const compareByPriority = (
  a: ReviewState | undefined,
  b: ReviewState | undefined,
  today: Day,
): number => {
  const rank = (s: ReviewState | undefined): number =>
    s === undefined ? 1 : isDue(s, today) ? 0 : 2;
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (a === undefined || b === undefined) return 0;
  if (ra === 0) {
    if (a.lapses !== b.lapses) return b.lapses - a.lapses;
    if (a.box !== b.box) return a.box - b.box;
  }
  return a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0;
};

/** Oldest day first; a missing day (never seen) goes last. For repeat lessons: oldest untouched first. */
export const compareByAge = (a: Day | undefined, b: Day | undefined): number =>
  a === b ? 0 : a === undefined ? 1 : b === undefined ? -1 : a < b ? -1 : 1;

export type Level = 'new' | 'learning' | 'known';

export const levelOf = (s: ReviewState | undefined): Level =>
  s === undefined ? 'new' : s.box >= 4 ? 'known' : 'learning';
