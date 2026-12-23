import { describe, expect, it } from 'vitest';
import {
  compareByAge,
  compareByPriority,
  INTERVALS,
  isDue,
  levelOf,
  review,
  type ReviewState,
} from './srs.ts';

const T = '2026-12-14';
const state = (p: Partial<ReviewState>): ReviewState => ({
  box: 1,
  dueOn: T,
  lapses: 0,
  correct: 0,
  wrong: 0,
  lastSeen: T,
  ...p,
});

describe('review', () => {
  it('moves a new item to box 1, due tomorrow, on a correct answer', () => {
    expect(review(undefined, true, T)).toEqual(state({ box: 1, dueOn: '2026-12-15', correct: 1 }));
  });

  it('climbs the boxes with growing intervals and stops at the last', () => {
    let s: ReviewState | undefined;
    let today = T;
    const waits: number[] = [];
    for (let i = 0; i < 8; i++) {
      s = review(s, true, today);
      waits.push(INTERVALS[s.box] ?? -1);
      today = s.dueOn;
    }
    expect(waits).toEqual([1, 2, 4, 8, 16, 32, 32, 32]);
    expect(levelOf(s)).toBe('known');
  });

  it('sends a wrong answer back to box 0, due today, and counts a lapse', () => {
    const s = review(state({ box: 5, dueOn: '2026-12-10' }), false, T);
    expect(s).toMatchObject({ box: 0, dueOn: T, lapses: 1, wrong: 1 });
    expect(isDue(s, T)).toBe(true);
    expect(levelOf(s)).toBe('learning');
  });

  it('does not move a not-yet-due item on a correct practice answer', () => {
    const s = review(state({ box: 3, dueOn: '2026-12-20' }), true, T);
    expect(s).toMatchObject({ box: 3, dueOn: '2026-12-20', correct: 1 });
  });

  it('knows what is due', () => {
    expect(isDue(undefined, T)).toBe(true);
    expect(isDue(state({ dueOn: '2026-12-15' }), T)).toBe(false);
    expect(levelOf(undefined)).toBe('new');
  });
});

describe('compareByPriority', () => {
  // Wrapped: Array#sort moves bare `undefined` to the end without calling the comparator.
  const sort = (xs: (ReviewState | undefined)[]) =>
    xs
      .map((s) => ({ s }))
      .sort((a, b) => compareByPriority(a.s, b.s, T))
      .map((x) => x.s);

  it('puts due before new before not due, and the hardest due first', () => {
    const easy = state({ box: 3, dueOn: '2026-12-01' });
    const lapsed = state({ box: 2, lapses: 4 });
    const low = state({ box: 0 });
    const later = state({ dueOn: '2026-12-30' });
    const sooner = state({ dueOn: '2026-12-20' });
    expect(sort([later, undefined, easy, sooner, low, lapsed])).toEqual([
      lapsed,
      low,
      easy,
      undefined,
      sooner,
      later,
    ]);
  });

  it('orders equally hard due items by due day', () => {
    const a = state({ dueOn: '2026-12-01' });
    const b = state({ dueOn: '2026-12-02' });
    expect(sort([b, a])).toEqual([a, b]);
    expect(compareByPriority(a, a, T)).toBe(0);
    expect(compareByPriority(undefined, undefined, T)).toBe(0);
  });
});

describe('compareByAge (repeat lessons, user 2026-12-23)', () => {
  it('puts the oldest day first and a never-seen item last', () => {
    expect(['2026-12-05', undefined, '2026-11-01'].sort(compareByAge)).toEqual([
      '2026-11-01',
      '2026-12-05',
      undefined,
    ]);
    expect(compareByAge('2026-11-01', '2026-11-01')).toBe(0);
  });
});
