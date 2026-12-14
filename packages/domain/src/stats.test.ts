import { describe, expect, it } from 'vitest';
import { progressKey } from './model.ts';
import { computeStats } from './stats.ts';
import type { ReviewState } from './srs.ts';
import { TODAY } from './testing.ts';

const st = (p: Partial<ReviewState>): ReviewState => ({
  box: 1,
  dueOn: '2026-12-20',
  lapses: 0,
  correct: 1,
  wrong: 0,
  lastSeen: TODAY,
  ...p,
});

describe('computeStats', () => {
  it('counts new, learning, known, due and struggling per topic', () => {
    const progress = new Map([
      [progressKey('word', 2, 'es-ru'), st({ box: 5 })],
      [progressKey('word', 2, 'ru-es'), st({ box: 4 })],
      [progressKey('word', 3, 'es-ru'), st({ box: 5 })],
      [progressKey('grammar', 1, 'gap'), st({ box: 0, dueOn: TODAY, lapses: 3 })],
    ]);
    const { byTopic, total } = computeStats(
      [
        { kind: 'word', id: 1, topicId: 1 },
        { kind: 'word', id: 2, topicId: 1 },
        { kind: 'word', id: 3, topicId: 2 },
        { kind: 'grammar', id: 1, topicId: 2 },
        { kind: 'verb', id: 1, topicId: null },
      ],
      progress,
      TODAY,
    );
    expect(byTopic.get(1)).toEqual({
      total: 2,
      new: 1,
      learning: 0,
      known: 1,
      due: 0,
      struggling: 0,
    });
    expect(byTopic.get(2)).toEqual({
      total: 2,
      new: 0,
      learning: 2,
      known: 0,
      due: 1,
      struggling: 1,
    });
    expect(byTopic.get(null)).toMatchObject({ total: 1, new: 1 });
    expect(total).toEqual({ total: 5, new: 2, learning: 2, known: 1, due: 1, struggling: 1 });
  });
});
