import { describe, expect, it } from 'vitest';
import { seeded, shuffle } from './random.ts';

describe('random', () => {
  it('shuffles deterministically with a seed and keeps every item', () => {
    const a = shuffle([1, 2, 3, 4, 5], seeded(1));
    expect(a).toEqual(shuffle([1, 2, 3, 4, 5], seeded(1)));
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('yields numbers in [0, 1)', () => {
    const r = seeded(42);
    for (let i = 0; i < 100; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
