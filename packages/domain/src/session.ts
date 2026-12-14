/** Session building for every mode (R5, R6; docs/ARCHITECTURE.md § Sessions). */
import type { Day } from './dates.ts';
import {
  type Direction,
  type Grammar,
  type ProgressMap,
  progressKey,
  type Verb,
  VERB_DIRECTIONS,
  type Word,
} from './model.ts';
import { type Rng, shuffle } from './random.ts';
import type { ItemKind, Mode } from './schemas.ts';
import { compareByPriority, isDue, type ReviewState } from './srs.ts';
import { PERSON_LABELS, PERSONS, regularForm, TENSE_LABELS } from './verbs.ts';

export interface LearnExercise {
  type: 'learn';
  kind: 'word';
  itemId: number;
  es: string;
  ru: string;
  note: string | null;
}
export interface ChoiceExercise {
  type: 'choice';
  kind: 'word';
  itemId: number;
  direction: 'es-ru' | 'ru-es';
  prompt: string;
  note: string | null;
  options: string[];
  answer: string;
}
export interface MatchExercise {
  type: 'match';
  kind: 'word';
  direction: 'es-ru' | 'ru-es';
  pairs: { itemId: number; left: string; right: string }[];
}
export interface GapExercise {
  type: 'gap';
  kind: 'grammar';
  itemId: number;
  direction: 'gap';
  before: string;
  after: string;
  options: string[];
  answer: string;
  hint: string | null;
  explanation: string | null;
}
export interface VerbExercise {
  type: 'verb';
  kind: 'verb';
  itemId: number;
  direction: Direction;
  infinitive: string;
  ru: string;
  tense: string;
  person: string;
  options: string[];
  answer: string;
}
export type Exercise = LearnExercise | ChoiceExercise | MatchExercise | GapExercise | VerbExercise;

export interface SessionInput {
  /** Words of the chosen topics. */
  words: readonly Word[];
  grammar: readonly Grammar[];
  verbs: readonly Verb[];
  /** Every word in the bank, for distractors and matching when the topics are small. */
  bank: readonly Word[];
  progress: ProgressMap;
  mode: Mode;
  today: Day;
  size: number;
  rng: Rng;
}

export interface Session {
  /** True when nothing was due or new, so not-due items are practised. */
  practice: boolean;
  exercises: Exercise[];
}

export const OPTIONS = 4;
export const MATCH_PAIRS = 5;
export const MATCH_EVERY = 8;
export const NEW_PER_SESSION = 8;
const LEARN_CHUNK = 4;

interface Unit {
  kind: ItemKind;
  id: number;
  direction: Direction;
  state: ReviewState | undefined;
}

const unitsOf = (
  input: SessionInput,
  kinds: readonly ItemKind[],
  ruEsAfterEsRu: boolean,
): Unit[] => {
  const st = (k: ItemKind, id: number, d: Direction) => input.progress.get(progressKey(k, id, d));
  const units: Unit[] = [];
  if (kinds.includes('word'))
    for (const w of input.words) {
      const esRu = st('word', w.id, 'es-ru');
      units.push({ kind: 'word', id: w.id, direction: 'es-ru', state: esRu });
      if (!ruEsAfterEsRu || (esRu !== undefined && esRu.box > 0))
        units.push({
          kind: 'word',
          id: w.id,
          direction: 'ru-es',
          state: st('word', w.id, 'ru-es'),
        });
    }
  if (kinds.includes('grammar'))
    for (const g of input.grammar)
      units.push({
        kind: 'grammar',
        id: g.id,
        direction: 'gap',
        state: st('grammar', g.id, 'gap'),
      });
  if (kinds.includes('verb'))
    for (const v of input.verbs)
      for (const d of VERB_DIRECTIONS)
        units.push({ kind: 'verb', id: v.id, direction: d, state: st('verb', v.id, d) });
  return units;
};

/** Due and new units by priority; when there are none, every unit (practice). */
const pickUnits = (input: SessionInput, units: Unit[]): { practice: boolean; units: Unit[] } => {
  const sorted = shuffle(units, input.rng).sort((a, b) =>
    compareByPriority(a.state, b.state, input.today),
  );
  const fresh = sorted.filter((u) => isDue(u.state, input.today));
  return fresh.length > 0 ? { practice: false, units: fresh } : { practice: true, units: sorted };
};

const distractors = (answer: string, pool: readonly string[], n: number, rng: Rng): string[] => {
  const seen = new Set([answer.toLowerCase()]);
  const out: string[] = [];
  for (const p of shuffle(pool, rng)) {
    if (out.length >= n) break;
    if (seen.has(p.toLowerCase())) continue;
    seen.add(p.toLowerCase());
    out.push(p);
  }
  return out;
};

const wordChoice = (
  w: Word,
  direction: 'es-ru' | 'ru-es',
  input: SessionInput,
): ChoiceExercise | undefined => {
  const side = (x: Word) => (direction === 'es-ru' ? x.ru : x.es);
  const answer = side(w);
  const near = distractors(answer, input.words.map(side), OPTIONS - 1, input.rng);
  const far = distractors(answer, input.bank.map(side), OPTIONS - 1, input.rng).filter(
    (d) => !near.includes(d),
  );
  const wrong = [...near, ...far].slice(0, OPTIONS - 1);
  if (wrong.length === 0) return undefined;
  return {
    type: 'choice',
    kind: 'word',
    itemId: w.id,
    direction,
    prompt: direction === 'es-ru' ? w.es : w.ru,
    note: w.note,
    options: shuffle([answer, ...wrong], input.rng),
    answer,
  };
};

const learnCard = (w: Word): LearnExercise => ({
  type: 'learn',
  kind: 'word',
  itemId: w.id,
  es: w.es,
  ru: w.ru,
  note: w.note,
});

const gapExercise = (g: Grammar, rng: Rng): GapExercise => {
  const [before = '', after = ''] = g.sentence.split('___');
  return {
    type: 'gap',
    kind: 'grammar',
    itemId: g.id,
    direction: 'gap',
    before,
    after,
    options: shuffle([g.answer, ...g.wrong], rng),
    answer: g.answer,
    hint: g.hint,
    explanation: g.explanation,
  };
};

const verbExercise = (v: Verb, direction: Direction, rng: Rng): VerbExercise | undefined => {
  const person = Number(direction.slice(1));
  const answer = v.forms[person];
  const label = PERSON_LABELS[PERSONS[person] ?? 'yo'];
  if (answer === undefined) return undefined;
  const regular = regularForm(v.infinitive, v.tense, person);
  const guess = regular === undefined ? [] : distractors(answer, [regular], 1, rng);
  const others = distractors(answer, v.forms, OPTIONS - 1, rng).filter((f) => !guess.includes(f));
  const wrong = [...guess, ...others].slice(0, OPTIONS - 1);
  return {
    type: 'verb',
    kind: 'verb',
    itemId: v.id,
    direction,
    infinitive: v.infinitive,
    ru: v.ru,
    tense: TENSE_LABELS[v.tense],
    person: label,
    options: shuffle([answer, ...wrong], rng),
    answer,
  };
};

const matchRound = (
  words: readonly Word[],
  direction: 'es-ru' | 'ru-es',
): MatchExercise | undefined => {
  if (words.length < 2) return undefined;
  return {
    type: 'match',
    kind: 'word',
    direction,
    pairs: words.map((w) => ({
      itemId: w.id,
      left: direction === 'es-ru' ? w.es : w.ru,
      right: direction === 'es-ru' ? w.ru : w.es,
    })),
  };
};

const exerciseFor = (u: Unit, input: SessionInput, byId: Lookup): Exercise | undefined => {
  if (u.kind === 'word') {
    const w = byId.word.get(u.id);
    return w && wordChoice(w, u.direction === 'ru-es' ? 'ru-es' : 'es-ru', input);
  }
  if (u.kind === 'grammar') {
    const g = byId.grammar.get(u.id);
    return g && gapExercise(g, input.rng);
  }
  const v = byId.verb.get(u.id);
  return v && verbExercise(v, u.direction, input.rng);
};

interface Lookup {
  word: Map<number, Word>;
  grammar: Map<number, Grammar>;
  verb: Map<number, Verb>;
}

const lookup = (input: SessionInput): Lookup => ({
  word: new Map(input.words.map((w) => [w.id, w])),
  grammar: new Map(input.grammar.map((g) => [g.id, g])),
  verb: new Map(input.verbs.map((v) => [v.id, v])),
});

/** Word units that are new (never answered) become learn cards, then their tests, in chunks. */
const withLearnCards = (units: Unit[], input: SessionInput, byId: Lookup): Exercise[] => {
  const out: Exercise[] = [];
  let newWords: Unit[] = [];
  let newCount = 0;
  const flush = () => {
    const cards = newWords.map((u) => byId.word.get(u.id)).filter((w) => w !== undefined);
    out.push(...cards.map(learnCard));
    for (const u of shuffle(newWords, input.rng)) {
      const e = exerciseFor(u, input, byId);
      if (e) out.push(e);
    }
    newWords = [];
  };
  for (const u of units) {
    if (u.kind === 'word' && u.state === undefined && u.direction === 'es-ru') {
      if (newCount >= NEW_PER_SESSION) continue;
      newCount++;
      newWords.push(u);
      if (newWords.length === LEARN_CHUNK) flush();
      continue;
    }
    if (u.state === undefined && u.kind !== 'word') flush();
    const e = exerciseFor(u, input, byId);
    if (e) out.push(e);
  }
  flush();
  return out;
};

/** A match round after every MATCH_EVERY exercises, from the session's words. */
const withMatchRounds = (exercises: Exercise[], input: SessionInput): Exercise[] => {
  const pool = input.words.length >= MATCH_PAIRS ? input.words : [];
  if (pool.length === 0) return exercises;
  const out: Exercise[] = [];
  exercises.forEach((e, i) => {
    out.push(e);
    if ((i + 1) % MATCH_EVERY === 0) {
      const round = matchRound(
        shuffle(pool, input.rng).slice(0, MATCH_PAIRS),
        i % 2 ? 'ru-es' : 'es-ru',
      );
      if (round) out.push(round);
    }
  });
  return out;
};

/** Mixed: among new items, words come first, so a fresh topic opens with word cards (R5). */
const newWordsFirst = (units: Unit[]): Unit[] => {
  const rank = (u: Unit) => (u.state !== undefined ? 0 : u.kind === 'word' ? 1 : 2);
  return units
    .map((u, i) => ({ u, i }))
    .sort((a, b) => rank(a.u) - rank(b.u) || a.i - b.i)
    .map((x) => x.u);
};

const KINDS_BY_MODE: Record<Exclude<Mode, 'learn' | 'match'>, readonly ItemKind[]> = {
  mixed: ['word', 'grammar', 'verb'],
  test: ['word'],
  grammar: ['grammar'],
  verbs: ['verb'],
};

export const buildSession = (input: SessionInput): Session => {
  const byId = lookup(input);
  if (input.mode === 'learn') {
    const { practice, units } = pickUnits(input, unitsOf(input, ['word'], true));
    const ids = [...new Set(units.map((u) => u.id))];
    const cards = ids.map((id) => byId.word.get(id)).filter((w) => w !== undefined);
    return { practice, exercises: cards.slice(0, input.size).map(learnCard) };
  }
  if (input.mode === 'match') {
    const { practice, units } = pickUnits(input, unitsOf(input, ['word'], false));
    const words = [...new Set(units.map((u) => u.id))]
      .map((id) => byId.word.get(id))
      .filter((w) => w !== undefined);
    const filled =
      words.length >= MATCH_PAIRS ? words : [...words, ...shuffle(input.bank, input.rng)];
    const unique = [...new Map(filled.map((w) => [w.id, w])).values()];
    const rounds: Exercise[] = [];
    for (
      let i = 0;
      i * MATCH_PAIRS < unique.length && rounds.length < Math.ceil(input.size / MATCH_PAIRS);
      i++
    ) {
      const round = matchRound(
        unique.slice(i * MATCH_PAIRS, (i + 1) * MATCH_PAIRS),
        i % 2 ? 'ru-es' : 'es-ru',
      );
      if (round) rounds.push(round);
    }
    return { practice, exercises: rounds };
  }
  const mixed = input.mode === 'mixed';
  const { practice, units } = pickUnits(input, unitsOf(input, KINDS_BY_MODE[input.mode], mixed));
  const exercises = mixed
    ? withMatchRounds(withLearnCards(newWordsFirst(units), input, byId), input)
    : units.map((u) => exerciseFor(u, input, byId)).filter((e) => e !== undefined);
  return { practice, exercises: exercises.slice(0, input.size) };
};
