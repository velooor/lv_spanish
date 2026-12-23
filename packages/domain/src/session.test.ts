import { describe, expect, it } from 'vitest';
import { type ProgressMap, progressKey } from './model.ts';
import { seeded } from './random.ts';
import type { Mode } from './schemas.ts';
import {
  buildSession,
  type Exercise,
  materialFor,
  NEW_WORDS_PER_LESSON,
  relatedTo,
  type SessionInput,
} from './session.ts';
import type { ReviewState } from './srs.ts';
import { grammar, TODAY, verb, words } from './testing.ts';

const st = (p: Partial<ReviewState> = {}): ReviewState => ({
  box: 2,
  dueOn: '2026-12-30',
  lapses: 0,
  correct: 1,
  wrong: 0,
  lastSeen: TODAY,
  ...p,
});

/** Progress where only these persons of a verb are due: fewer than three ask single forms. */
const duePersons = (verbId: number, due: number[]): ProgressMap =>
  new Map(due.map((i) => [progressKey('verb', verbId, `p${String(i)}`), st({ dueOn: TODAY })]));

const input = (p: Partial<SessionInput> = {}): SessionInput => {
  const ws = words(6);
  return {
    words: ws,
    grammar: [],
    verbs: [],
    bank: ws,
    progress: new Map(),
    mode: 'mixed',
    today: TODAY,
    size: 40,
    rng: seeded(7),
    ...p,
  };
};

const types = (es: Exercise[]) => es.map((e) => e.type);

describe('buildSession — mixed', () => {
  it('starts a fresh topic with learn cards, then tests them (R5)', () => {
    const s = buildSession(input({ words: words(3), bank: words(3) }));
    expect(s.practice).toBe(false);
    expect(types(s.exercises)).toEqual(['learn', 'learn', 'learn', 'choice', 'choice', 'choice']);
    const choice = s.exercises[3];
    expect(choice?.type === 'choice' && choice.direction).toBe('es-ru');
  });

  it('brings five new words per lesson: their cards, then their tests (user, 2026-12-23)', () => {
    const s = buildSession(input({ words: words(20), bank: words(20) }));
    const t = types(s.exercises).filter((x) => x !== 'match');
    expect(s.lesson).toBe('new');
    expect(t.filter((x) => x === 'learn')).toHaveLength(NEW_WORDS_PER_LESSON);
    expect(t.slice(0, 10)).toEqual([
      ...Array<string>(5).fill('learn'),
      ...Array<string>(5).fill('choice'),
    ]);
  });

  it('tests due words in both directions once ES → RU left box 0', () => {
    const progress: ProgressMap = new Map([
      [progressKey('word', 1, 'es-ru'), st({ box: 1, dueOn: TODAY })],
      [progressKey('word', 2, 'es-ru'), st({ box: 0, dueOn: TODAY })],
    ]);
    const ws = words(2);
    const s = buildSession(input({ words: ws, bank: words(6), progress }));
    const dirs = s.exercises.map((e) =>
      e.type === 'choice' ? `${String(e.itemId)}:${e.direction}` : e.type,
    );
    expect(dirs.sort()).toEqual(['1:es-ru', '1:ru-es', '2:es-ru']);
  });

  it('skips items that are not due and practises when nothing is due', () => {
    const progress: ProgressMap = new Map(
      words(6).flatMap((w) => [
        [progressKey('word', w.id, 'es-ru'), st()],
        [progressKey('word', w.id, 'ru-es'), st()],
      ]),
    );
    const s = buildSession(input({ progress, mode: 'test' }));
    expect(s.practice).toBe(true);
    expect(s.exercises).toHaveLength(12);
  });

  it('a repeat lesson asks only seen words, the longest untouched first (user, 2026-12-23)', () => {
    const progress: ProgressMap = new Map([
      [progressKey('word', 5, 'es-ru'), st({ lastSeen: '2026-12-01' })],
      [progressKey('word', 3, 'es-ru'), st({ lastSeen: '2026-11-01' })],
      [progressKey('word', 4, 'es-ru'), st({ lastSeen: '2026-12-10' })],
    ]);
    const s = buildSession(input({ progress, mode: 'test', lesson: 6 }));
    expect(s.lesson).toBe('repeat');
    const ids = s.exercises.map((e) => e.type === 'choice' && e.itemId);
    expect([...new Set(ids)]).toEqual([3, 5, 4]);
    expect(types(s.exercises)).not.toContain('learn');
  });

  it('inserts a match round every eight exercises', () => {
    const s = buildSession(
      input({ words: words(10), bank: words(10), grammar: [grammar(1), grammar(2)] }),
    );
    expect(s.exercises[8]?.type).toBe('match');
    const m = s.exercises[8];
    expect(m?.type === 'match' && m.pairs).toHaveLength(5);
  });

  it('opens a fresh topic with word cards even when it has grammar and verbs', () => {
    const s = buildSession(
      input({ words: words(2), bank: words(6), grammar: [grammar(1)], verbs: [verb(1)] }),
    );
    expect(types(s.exercises).slice(0, 2)).toEqual(['learn', 'learn']);
  });

  it('mixes grammar and verbs in', () => {
    const s = buildSession(input({ words: [], bank: [], grammar: [grammar(1)], verbs: [verb(1)] }));
    // A new verb comes as its whole table (user, 2026-12-16).
    expect(types(s.exercises).sort()).toEqual(['gap', 'table']);
    const two = buildSession(
      input({
        words: [],
        bank: [],
        verbs: [verb(1)],
        progress: duePersons(1, [0, 4]),
        lesson: 6,
      }),
    );
    expect(types(two.exercises)).toEqual(['verb', 'verb']);
  });

  it('respects the size', () => {
    expect(buildSession(input({ size: 3 })).exercises).toHaveLength(3);
  });
});

describe('buildSession — mixed: related verb and grammar tasks (user, 2026-12-15)', () => {
  const tener = { id: 50, es: 'tener', ru: 'иметь', note: null, topicId: 1 };
  const tiene = {
    ...grammar(70),
    sentence: 'Ella ___ un perro.',
    answer: 'tiene',
    wrong: ['tengo', 'tienes'],
  };
  const libro = { ...grammar(71), sentence: 'Leo ___.', answer: 'libro', wrong: ['mesa', 'casa'] };
  const other = grammar(72); // answer "soy": unrelated to tener

  it('links a word to its verb and to gaps answered by the word or a verb form', () => {
    const elLibro = { id: 51, es: 'el libro', ru: 'книга', note: null, topicId: 1 };
    const rel = relatedTo(tener, [verb(60)], [tiene, libro, other]);
    expect(rel.verbs.map((v) => v.id)).toEqual([60]);
    expect(rel.grammar.map((g) => g.id)).toEqual([70]);
    expect(relatedTo(elLibro, [verb(60)], [tiene, libro, other]).grammar.map((g) => g.id)).toEqual([
      71,
    ]);
    expect(relatedTo({ ...tener, es: ' Tener ' }, [verb(60)], []).verbs).toHaveLength(1);
  });

  it('follows the word with its verb form and grammar gap', () => {
    const ws = [tener, ...words(3)];
    const s = buildSession(
      input({ words: ws, bank: ws, verbs: [verb(60)], grammar: [tiene, other] }),
    );
    const tenerTest = s.exercises.findIndex(
      (e) => e.type === 'choice' && e.itemId === 50 && e.direction === 'es-ru',
    );
    expect(tenerTest).toBeGreaterThanOrEqual(0);
    const next = s.exercises.slice(tenerTest + 1, tenerTest + 3);
    expect(next.map((e) => e.type).sort()).toEqual(['gap', 'verb']);
    expect(next.find((e) => e.type === 'gap')?.itemId).toBe(70);
  });

  it('finds a related verb imported under another topic', () => {
    const ws = [tener];
    const s = buildSession(
      input({ words: ws, bank: [...ws, ...words(4)], related: { verbs: [verb(60)], grammar: [] } }),
    );
    expect(s.exercises.some((e) => e.type === 'verb' && e.itemId === 60)).toBe(true);
  });

  it('keeps room for grammar and verbs when many new words wait', () => {
    const ws = words(30);
    const s = buildSession(
      input({ words: ws, bank: ws, size: 18, grammar: [grammar(80), grammar(81), grammar(82)] }),
    );
    expect(s.exercises.filter((e) => e.type === 'learn')).toHaveLength(5);
    expect(s.exercises.filter((e) => e.type === 'gap')).toHaveLength(3);
  });

  it('a lesson of new material has no learned words, however many are due (user, 2026-12-23)', () => {
    const ws = words(60);
    const progress: ProgressMap = new Map(
      ws
        .slice(0, 40)
        .flatMap((w) => [
          [progressKey('word', w.id, 'es-ru'), st({ box: 1, dueOn: '2026-12-10' })] as const,
          [progressKey('word', w.id, 'ru-es'), st({ box: 1, dueOn: '2026-12-10' })] as const,
        ]),
    );
    const s = buildSession(input({ words: ws, bank: ws, progress, size: 20 }));
    expect(s.lesson).toBe('new');
    expect(s.exercises.filter((e) => e.type === 'learn')).toHaveLength(5);
    expect(s.exercises[0]?.type).toBe('learn');
    expect(s.exercises.every((e) => e.type === 'match' || ('itemId' in e && e.itemId > 40))).toBe(
      true,
    );
  });

  it('a repeat lesson in Mixed has no cards and no new items, oldest first, tables included', () => {
    const ws = words(8);
    const progress = new Map<string, ReviewState>([
      [progressKey('word', 1, 'es-ru'), st({ lastSeen: '2026-12-05' })],
      [progressKey('word', 2, 'es-ru'), st({ lastSeen: '2026-11-20' })],
      ...[0, 1, 2, 3, 4, 5]
        .map((i) => [progressKey('verb', 1, `p${String(i)}`), st()] as const)
        .map(([k, v]) => [k, { ...v, lastSeen: '2026-11-01' }] as const),
    ]);
    const s = buildSession(
      input({ words: ws, bank: ws, verbs: [verb(1)], grammar: [grammar(1)], progress, lesson: 6 }),
    );
    expect(s.lesson).toBe('repeat');
    expect(s.practice).toBe(true);
    // The table's persons are the oldest; then word 2 (both directions), then word 1.
    expect(types(s.exercises)).toEqual(['table', 'choice', 'choice', 'choice', 'choice']);
    expect([...new Set(s.exercises.slice(1).map((e) => e.type === 'choice' && e.itemId))]).toEqual([
      2, 1,
    ]);
  });

  it('falls back to the other kind of lesson when one is empty', () => {
    const ws = words(3);
    expect(buildSession(input({ words: ws, bank: ws, lesson: 6 })).lesson).toBe('new');
    const progress = new Map(ws.map((w) => [progressKey('word', w.id, 'es-ru'), st()]));
    const s = buildSession(input({ words: ws, bank: ws, progress, lesson: 1 }));
    expect(s.lesson).toBe('repeat');
    expect(s.exercises.length).toBeGreaterThan(0);
  });

  it('the next lesson brings other words once the first was answered', () => {
    const ws = words(12);
    let progress: ProgressMap = new Map();
    const seen = new Set<number>();
    for (let lesson = 1; lesson <= 5; lesson++) {
      const s = buildSession(input({ words: ws, bank: ws, progress, lesson, size: 20 }));
      const cards = s.exercises.filter((e) => e.type === 'learn').map((e) => e.itemId);
      for (const id of cards) expect(seen.has(id)).toBe(false);
      for (const id of cards) seen.add(id);
      progress = new Map([
        ...progress,
        ...cards.map((id) => [progressKey('word', id, 'es-ru'), st()] as const),
      ]);
    }
    expect(seen.size).toBe(12);
  });

  it('uses each related task once, even when two words lead to it', () => {
    const ws = [tener, { ...tener, id: 52, ru: 'обладать' }];
    const s = buildSession(input({ words: ws, bank: [...ws, ...words(3)], grammar: [tiene] }));
    expect(s.exercises.filter((e) => e.type === 'gap')).toHaveLength(1);
  });
});

describe('buildSession — exercises', () => {
  it('gives four options with exactly one correct, never the answer twice', () => {
    const s = buildSession(input({ mode: 'test' }));
    for (const e of s.exercises) {
      if (e.type !== 'choice') throw new Error('choice expected');
      expect(e.options).toHaveLength(4);
      expect(e.options.filter((o) => o === e.answer)).toHaveLength(1);
      expect(new Set(e.options).size).toBe(4);
    }
  });

  it('takes distractors from the bank when the topic is small', () => {
    const s = buildSession(input({ words: words(1), bank: words(6), mode: 'test' }));
    const e = s.exercises[0];
    expect(e?.type === 'choice' && e.options).toHaveLength(4);
  });

  it('turns a lone word without distractors into nothing to test', () => {
    const s = buildSession(input({ words: words(1), bank: words(1), mode: 'test' }));
    expect(s.exercises).toEqual([]);
  });

  it('builds a gap with the sentence split around it', () => {
    const s = buildSession(input({ words: [], grammar: [grammar(1)], mode: 'grammar' }));
    expect(s.exercises[0]).toMatchObject({
      type: 'gap',
      before: 'Yo ',
      after: ' 1.',
      answer: 'soy',
    });
    const e = s.exercises[0];
    expect(e?.type === 'gap' && [...e.options].sort()).toEqual(['eres', 'es', 'estoy', 'soy']);
  });

  it('offers the regular guess among verb options', () => {
    const s = buildSession(
      input({
        words: [],
        verbs: [verb(1)],
        mode: 'verbs',
        progress: duePersons(1, [0, 1]),
        lesson: 6,
      }),
    );
    expect(s.exercises).toHaveLength(2);
    const yo = s.exercises.find((e) => e.type === 'verb' && e.direction === 'p0');
    expect(yo).toMatchObject({ answer: 'tengo', person: 'yo', tense: 'Presente' });
    expect(yo?.type === 'verb' && yo.options).toContain('teno');
    expect(yo?.type === 'verb' && yo.options).toHaveLength(4);
  });
});

describe('buildSession — learn and match', () => {
  const run = (mode: Mode, p: Partial<SessionInput> = {}) => buildSession(input({ mode, ...p }));

  it('learn shows five new cards, then tests those words (user, 2026-12-23)', () => {
    const progress: ProgressMap = new Map([
      [progressKey('word', 1, 'es-ru'), st({ dueOn: TODAY })],
    ]);
    const s = run('learn', { progress, words: words(9), bank: words(9) });
    expect(types(s.exercises)).toEqual([
      ...Array<string>(5).fill('learn'),
      ...Array<string>(5).fill('choice'),
    ]);
    const cards = s.exercises.slice(0, 5).map((e) => e.type === 'learn' && e.itemId);
    expect(new Set(cards).size).toBe(5);
    expect(cards).not.toContain(1);
  });

  it('a test lesson of new words takes five words, both directions', () => {
    const s = run('test', { words: words(9), bank: words(9) });
    expect(new Set(s.exercises.map((e) => e.type === 'choice' && e.itemId)).size).toBe(5);
    expect(s.exercises).toHaveLength(10);
  });

  it('match takes never-seen words in a new lesson and the oldest in a repeat one', () => {
    const ws = words(10);
    const progress = new Map(
      ws
        .slice(0, 5)
        .map((w, i) => [
          progressKey('word', w.id, 'es-ru'),
          st({ lastSeen: `2026-11-0${String(i + 1)}` }),
        ]),
    );
    const ids = (lesson: number) =>
      (
        run('match', { words: ws, bank: ws, progress, lesson, size: 5 }).exercises[0] as {
          pairs: { itemId: number }[];
        }
      ).pairs
        .map((p) => p.itemId)
        .sort((a, b) => a - b);
    expect(ids(1)).toEqual([6, 7, 8, 9, 10]);
    expect(ids(6)).toEqual([1, 2, 3, 4, 5]);
  });

  it('match builds rounds of five pairs, alternating direction', () => {
    const s = run('match', { words: words(10), bank: words(10), size: 10 });
    expect(s.exercises).toHaveLength(2);
    expect(s.exercises.map((e) => e.type === 'match' && e.direction)).toEqual(['es-ru', 'ru-es']);
    const r = s.exercises[1];
    expect(r?.type === 'match' && r.pairs[0]?.left).toMatch(/^ru/);
  });

  it('match fills a small topic from the bank', () => {
    const s = run('match', { words: words(2), bank: words(8), size: 5 });
    const r = s.exercises[0];
    expect(r?.type === 'match' && r.pairs).toHaveLength(5);
  });

  it('match needs at least two words', () => {
    expect(run('match', { words: words(1), bank: words(1) }).exercises).toEqual([]);
  });
});

describe('buildSession — a big bank (Polish production, 2026-12-15)', () => {
  // A session over hundreds of words ran the Worker out of CPU (HTTP 503): every word got an
  // exercise and a shuffle of the whole bank before the session was cut to its size. The random
  // calls count that work.
  const big = words(3000);
  const tasks = Array.from({ length: 300 }, (_, i) => grammar(5000 + i));
  const verbs = Array.from({ length: 100 }, (_, i) => verb(9000 + i));
  const counted = () => {
    const rng = seeded(3);
    let calls = 0;
    return {
      rng: () => {
        calls++;
        return rng();
      },
      calls: () => calls,
    };
  };

  it.each<Mode>(['mixed', 'test', 'grammar', 'verbs', 'learn', 'match'])(
    'builds only what one session needs in %s mode',
    (mode) => {
      const c = counted();
      const s = buildSession(
        input({
          words: big,
          bank: big,
          grammar: tasks,
          verbs,
          related: { grammar: tasks, verbs },
          mode,
          size: 20,
          rng: c.rng,
        }),
      );
      expect(s.exercises.length).toBeGreaterThan(0);
      expect(s.exercises.length).toBeLessThanOrEqual(20);
      // Ranking the units shuffles them once (about 7000 here); more means per-question work.
      expect(c.calls()).toBeLessThan(20_000);
    },
  );
});

describe('materialFor (R6, R20: one rule for the Worker and the offline app)', () => {
  const bank = {
    words: [...words(3, 1), ...words(2, 2, 10), ...words(1, null, 20)],
    grammar: [grammar(1), { ...grammar(2), topicId: 2 }],
    verbs: [verb(1), { ...verb(2), topicId: null }],
  };

  it("takes the chosen topics' items and the whole bank for distractors", () => {
    const m = materialFor(bank, [2], 'test');
    expect(m.words.map((w) => w.id)).toEqual([10, 11]);
    expect(m.grammar.map((g) => g.id)).toEqual([2]);
    expect(m.verbs).toEqual([]);
    expect(m.bank).toHaveLength(6);
    expect(m.related).toBeUndefined();
  });

  it('in Mixed, also every grammar item and verb (related tasks from any topic)', () => {
    const m = materialFor(bank, [1], 'mixed');
    expect(m.related?.grammar).toHaveLength(2);
    expect(m.related?.verbs).toHaveLength(2);
    expect(m.verbs.map((v) => v.id)).toEqual([1]);
  });

  it('builds the same session from the bank as from the hand-picked input', () => {
    const progress: ProgressMap = new Map();
    const common = { progress, today: TODAY, size: 10 } as const;
    for (const mode of ['mixed', 'test', 'grammar'] as const) {
      const a = buildSession({ ...materialFor(bank, [1], mode), ...common, mode, rng: seeded(9) });
      const b = buildSession({
        words: bank.words.filter((w) => w.topicId === 1),
        grammar: [grammar(1)],
        verbs: [verb(1)],
        bank: bank.words,
        ...(mode === 'mixed' ? { related: { grammar: bank.grammar, verbs: bank.verbs } } : {}),
        ...common,
        mode,
        rng: seeded(9),
      });
      expect(a, mode).toEqual(b);
    }
  });
});

describe('buildSession — verb tables (user, 2026-12-16: "fill the whole table")', () => {
  it('asks a verb with three or more persons to go as one table, with regular guesses as decoys', () => {
    const s = buildSession(input({ words: [], verbs: [verb(1), verb(2)], mode: 'verbs', size: 1 }));
    expect(s.exercises).toHaveLength(1);
    const t = s.exercises[0];
    expect(t).toMatchObject({
      type: 'table',
      kind: 'verb',
      infinitive: 'tener',
      tense: 'Presente',
      persons: ['yo', 'tú', 'él / ella / usted', 'nosotros', 'vosotros', 'ellos / ellas / ustedes'],
      forms: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
    });
    if (t?.type !== 'table') return;
    expect(t.tiles).toHaveLength(8);
    const decoys = t.tiles.filter((x) => !t.forms.includes(x));
    // "teno", "tenes", "tene", "tenen" are the regular guesses that differ from the real forms.
    for (const d of decoys) expect(['teno', 'tenes', 'tene', 'tenen']).toContain(d);
  });

  it('keeps single forms for two due persons, and a table for three', () => {
    const two = buildSession(
      input({
        words: [],
        verbs: [verb(1)],
        mode: 'verbs',
        progress: duePersons(1, [2, 5]),
        lesson: 6,
      }),
    );
    expect(types(two.exercises)).toEqual(['verb', 'verb']);
    const three = buildSession(
      input({
        words: [],
        verbs: [verb(1)],
        mode: 'verbs',
        progress: duePersons(1, [0, 2, 5]),
        lesson: 6,
      }),
    );
    expect(types(three.exercises)).toEqual(['table']);
  });

  it('never asks a verb as a table and as a single form in one Mixed session', () => {
    const tener = { ...words(1)[0]!, es: 'tener', ru: 'иметь' };
    for (let seed = 1; seed < 20; seed++) {
      const s = buildSession(
        input({ words: [tener], bank: words(6), verbs: [verb(1)], rng: seeded(seed) }),
      );
      const asked = s.exercises.filter((e) => e.kind === 'verb');
      const tables = asked.filter((e) => e.type === 'table');
      expect(tables.length === 0 || asked.length === 1, String(seed)).toBe(true);
    }
  });
});

describe('buildSession — wrong options of the same type (user, 2026-12-16)', () => {
  const typed = (id: number, type: 'noun' | 'verb' | null) => ({
    ...words(1, 1, id)[0]!,
    type,
  });

  it('answers a verb among verbs when the bank has enough of them', () => {
    const verbsIn = [1, 2, 3, 4].map((i) => typed(i, 'verb'));
    const nouns = [5, 6, 7, 8, 9].map((i) => typed(i, 'noun'));
    const bank = [...verbsIn, ...nouns];
    for (let seed = 1; seed < 10; seed++) {
      const s = buildSession(
        input({ words: bank, bank, mode: 'test', rng: seeded(seed), size: 40 }),
      );
      for (const e of s.exercises) {
        if (e.type !== 'choice') continue;
        const side = (w: (typeof bank)[number]) => (e.direction === 'es-ru' ? w.ru : w.es);
        const type = bank.find((w) => w.id === e.itemId)?.type;
        const sameType = bank.filter((w) => w.type === type).map(side);
        for (const o of e.options) expect(sameType).toContain(o);
      }
    }
  });

  it('fills up with other words when a type has too few, and ignores the type when unknown', () => {
    const bank = [
      typed(1, 'verb'),
      typed(2, 'verb'),
      typed(3, 'noun'),
      typed(4, null),
      typed(5, 'noun'),
    ];
    const s = buildSession(input({ words: bank, bank, mode: 'test' }));
    for (const e of s.exercises) if (e.type === 'choice') expect(e.options).toHaveLength(4);
  });
});
