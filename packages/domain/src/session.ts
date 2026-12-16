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
import { normText } from './dedupe.ts';
import { type Rng, shuffle } from './random.ts';
import type { ItemKind, Mode } from './schemas.ts';
import { compareByPriority, isDue, type ReviewState } from './srs.ts';
import { type Language, SPANISH } from './language.ts';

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
/**
 * A verb's whole table in one tense (user, 2026-12-16: "fill the whole table"): the learner puts the
 * tiles in the six persons' rows. Each row is answered as its person (`p0`…`p5`).
 */
export interface TableExercise {
  type: 'table';
  kind: 'verb';
  itemId: number;
  infinitive: string;
  ru: string;
  tense: string;
  /** The six persons as shown, in the stored order. */
  persons: string[];
  /** The right form of each person, in the same order. */
  forms: string[];
  /** The forms and up to `TABLE_DECOYS` wrong ones, shuffled. Equal texts are separate tiles. */
  tiles: string[];
}
export type Exercise =
  LearnExercise | ChoiceExercise | MatchExercise | GapExercise | VerbExercise | TableExercise;

export interface SessionInput {
  /** Words of the chosen topics. */
  words: readonly Word[];
  grammar: readonly Grammar[];
  verbs: readonly Verb[];
  /** Every word in the bank, for distractors and matching when the topics are small. */
  bank: readonly Word[];
  /**
   * Every grammar item and verb in the bank (Mixed only): a word's related tasks come with it even
   * when they were imported under another topic. Optional; without it only the topics' own are used.
   */
  related?: { grammar: readonly Grammar[]; verbs: readonly Verb[] };
  progress: ProgressMap;
  /** The language being learned (persons, tenses, articles); Spanish when absent. */
  language?: Language;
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
/** Pools larger than this are sampled for wrong options instead of shuffled. */
export const SAMPLE_FROM = 64;
export const MATCH_PAIRS = 5;
export const MATCH_EVERY = 8;
export const NEW_PER_SESSION = 8;
const LEARN_CHUNK = 4;
/** A verb with at least this many persons to ask in a session is asked as one whole table. */
export const TABLE_MIN = 3;
/** Wrong tiles added to a table. */
export const TABLE_DECOYS = 2;

interface Unit {
  kind: ItemKind;
  id: number;
  direction: Direction;
  state: ReviewState | undefined;
  /** A whole verb table: the persons it asks (their progress units). */
  table?: Unit[];
}

/**
 * A verb with `TABLE_MIN` or more persons among `units` becomes one table unit, where its first
 * person was; its other persons leave the list (R6 Verbs, user 2026-12-16).
 */
const withTables = (units: Unit[]): Unit[] => {
  const persons = groupBy(
    units.filter((u) => u.kind === 'verb'),
    (u) => String(u.id),
  );
  const done = new Set<number>();
  const out: Unit[] = [];
  for (const u of units) {
    const group = u.kind === 'verb' ? (persons.get(String(u.id)) ?? []) : [];
    if (group.length < TABLE_MIN) out.push(u);
    else if (!done.has(u.id)) {
      done.add(u.id);
      out.push({ ...u, table: group });
    }
  }
  return out;
};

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
  // A big pool is sampled, not shuffled whole: a session asks dozens of questions over a bank of
  // hundreds, and shuffling it for each one ran the Worker out of CPU (2026-12-15).
  if (pool.length > SAMPLE_FROM) {
    for (let tries = 0; out.length < n && tries < n * 20; tries++) {
      const p = pool[Math.floor(rng() * pool.length)];
      if (p === undefined || seen.has(p.toLowerCase())) continue;
      seen.add(p.toLowerCase());
      out.push(p);
    }
    return out;
  }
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
  // Wrong options of the same type first (user, 2026-12-16: a verb is answered among verbs), from
  // the topic, then the bank; then any word, so there are always enough.
  const type = w.type ?? null;
  const sameType = (x: Word) => type !== null && x.type === type;
  const pools =
    type === null
      ? [input.words, input.bank]
      : [input.words.filter(sameType), input.bank.filter(sameType), input.words, input.bank];
  const wrong: string[] = [];
  for (const pool of pools) {
    if (wrong.length >= OPTIONS - 1) break;
    for (const d of distractors(answer, pool.map(side), OPTIONS - 1, input.rng))
      if (wrong.length < OPTIONS - 1 && !wrong.some((x) => x.toLowerCase() === d.toLowerCase()))
        wrong.push(d);
  }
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

const verbExercise = (
  v: Verb,
  direction: Direction,
  rng: Rng,
  lang: Language,
): VerbExercise | undefined => {
  const person = Number(direction.slice(1));
  const answer = v.forms[person];
  const label = lang.personLabels[lang.persons[person] ?? ''] ?? '';
  if (answer === undefined) return undefined;
  const regular = lang.regularForm(v.infinitive, v.tense, person);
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
    tense: lang.tenseLabels[v.tense] ?? v.tense,
    person: label,
    options: shuffle([answer, ...wrong], rng),
    answer,
  };
};

/**
 * A verb's whole table (user, 2026-12-16). Wrong tiles: the forms a learner would guess if the
 * verb were regular, then forms of the same verb in another tense; never a text equal to a form.
 */
const tableExercise = (
  v: Verb,
  others: readonly Verb[],
  rng: Rng,
  lang: Language,
): TableExercise => {
  const taken = new Set(v.forms.map((f) => f.toLowerCase()));
  const guesses = v.forms.flatMap((_, p) => lang.regularForm(v.infinitive, v.tense, p) ?? []);
  const otherTenses = others
    .filter((o) => o.id !== v.id && normText(o.infinitive) === normText(v.infinitive))
    .flatMap((o) => o.forms);
  const decoys: string[] = [];
  for (const pool of [guesses, otherTenses])
    for (const d of distractors(
      '',
      pool.filter((x) => !taken.has(x.toLowerCase())),
      TABLE_DECOYS - decoys.length,
      rng,
    )) {
      taken.add(d.toLowerCase());
      decoys.push(d);
    }
  return {
    type: 'table',
    kind: 'verb',
    itemId: v.id,
    infinitive: v.infinitive,
    ru: v.ru,
    tense: lang.tenseLabels[v.tense] ?? v.tense,
    persons: lang.persons.map((p) => lang.personLabels[p] ?? p),
    forms: v.forms,
    tiles: shuffle([...v.forms, ...decoys], rng),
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
  if (!v) return undefined;
  const lang = input.language ?? SPANISH;
  return u.table
    ? tableExercise(v, [...byId.verb.values()], input.rng, lang)
    : verbExercise(v, u.direction, input.rng, lang);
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

/**
 * Word units that are new (never answered) become learn cards, then their tests, in chunks. A word's
 * followers (its related tasks in Mixed) come right after its test.
 */
const withLearnCards = (
  units: Unit[],
  input: SessionInput,
  byId: Lookup,
  followers: ReadonlyMap<string, readonly Unit[]> = new Map(),
): Exercise[] => {
  const out: Exercise[] = [];
  const emit = (u: Unit) => {
    for (const x of [u, ...(followers.get(unitKey(u)) ?? [])]) {
      const e = exerciseFor(x, input, byId);
      if (e) out.push(e);
    }
  };
  let newWords: Unit[] = [];
  let newCount = 0;
  const flush = () => {
    const cards = newWords.map((u) => byId.word.get(u.id)).filter((w) => w !== undefined);
    out.push(...cards.map(learnCard));
    for (const u of shuffle(newWords, input.rng)) emit(u);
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
    emit(u);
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

/**
 * Mixed: the first chunk of new words always opens the session, so a learner with many due words
 * still meets new ones (user, 2026-12-16: Mixed showed no new-word cards); then due items, then
 * more new words, then new grammar and verbs (R5).
 */
const newWordsFirst = (units: Unit[]): Unit[] => {
  let reserved = 0;
  const rank = (u: Unit) => {
    if (u.state !== undefined) return 1;
    if (u.kind !== 'word') return 3;
    if (u.direction === 'es-ru' && reserved < LEARN_CHUNK) {
      reserved++;
      return 0;
    }
    return 2;
  };
  return units
    .map((u, i) => ({ u, i, r: rank(u) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.u);
};

/** "el libro" → "libro"; "el/la estudiante" → "estudiante" (for linking a word to a verb). */
const bare = (es: string, lang: Language): string => {
  const s = normText(es);
  const article = lang.articles.find((a) => s.startsWith(`${a} `));
  return article === undefined ? s : s.slice(article.length + 1);
};

/**
 * The verbs and grammar items related to a word (R6, Mixed): a verb whose infinitive is the word;
 * a grammar gap whose answer is the word, or the infinitive or a form of a related verb.
 */
export const relatedTo = (
  word: Word,
  verbs: readonly Verb[],
  grammar: readonly Grammar[],
  lang: Language = SPANISH,
): { verbs: Verb[]; grammar: Grammar[] } => relatedIndex(verbs, grammar, lang)(word);

/**
 * `relatedTo` for many words: the verbs and grammar are normalised and indexed once, so each word
 * is a few map lookups (a Mixed session over a big bank, 2026-12-15).
 */
export const relatedIndex = (
  verbs: readonly Verb[],
  grammar: readonly Grammar[],
  lang: Language = SPANISH,
): ((word: Word) => { verbs: Verb[]; grammar: Grammar[] }) => {
  const byInfinitive = groupBy(verbs, (v) => normText(v.infinitive));
  const byAnswer = groupBy(grammar, (g) => normText(g.answer));
  return (word) => {
    const base = bare(word.es, lang);
    const vs = byInfinitive.get(base) ?? [];
    const answers = new Set([base, normText(word.es)]);
    for (const v of vs) for (const f of [v.infinitive, ...v.forms]) answers.add(normText(f));
    const gs = new Set<Grammar>();
    for (const a of answers) for (const g of byAnswer.get(a) ?? []) gs.add(g);
    return { verbs: vs, grammar: grammar.filter((g) => gs.has(g)) };
  };
};

/** Words take at most this share of a Mixed session when grammar or verb tasks exist. */
export const MIXED_WORD_SHARE = 2 / 3;
/** At most this many related tasks follow a word. */
export const RELATED_PER_WORD = 2;

/**
 * A word's related tasks to show (Mixed): taken in priority order (most urgent first, ties at
 * random); one verb form and one grammar gap when due, otherwise one related task as practice.
 */
const pickRelated = (free: Unit[], input: SessionInput): Unit[] => {
  const candidates = shuffle(free, input.rng).sort((a, b) =>
    compareByPriority(a.state, b.state, input.today),
  );
  const due = candidates.filter((c) => isDue(c.state, input.today));
  const pick = [due.find((c) => c.kind === 'verb'), due.find((c) => c.kind === 'grammar')].filter(
    (c) => c !== undefined,
  );
  return (pick.length > 0 ? pick : candidates.slice(0, 1)).slice(0, RELATED_PER_WORD);
};

/**
 * Mixed (R6): words first among new items, each followed by its related verb and grammar tasks,
 * and room kept for grammar and verbs; learn cards and match rounds as before.
 */
const ALL_KINDS = ['word', 'grammar', 'verb'] as const;

/** The item keys (`verb:3`, `grammar:7`) of a word's related tasks. */
const itemKeys = (rel: { verbs: readonly Verb[]; grammar: readonly Grammar[] }): string[] => [
  ...rel.verbs.map((v) => `verb:${String(v.id)}`),
  ...rel.grammar.map((g) => `grammar:${String(g.id)}`),
];

const mixedSession = (input: SessionInput): Session => {
  const verbs = uniqueById([...input.verbs, ...(input.related?.verbs ?? [])]);
  const grammar = uniqueById([...input.grammar, ...(input.related?.grammar ?? [])]);
  const all = { ...input, verbs, grammar };
  const byId = lookup(all);
  const every = unitsOf(all, ALL_KINDS, true);
  const { practice, units: picked } = pickUnits(input, unitsOf(input, ALL_KINDS, true));
  const units = withTables(picked);
  const related = relatedIndex(verbs, grammar, input.language);
  const unitsOfItem = groupBy(every, (u) => `${u.kind}:${String(u.id)}`);
  const used = new Set<string>();
  const ordered = newWordsFirst(units);
  const hasOthers = ordered.some((u) => u.kind !== 'word');
  const wordBudget = hasOthers ? Math.ceil(input.size * MIXED_WORD_SHARE) : input.size;
  const out: Unit[] = [];
  const followers = new Map<string, Unit[]>();
  let wordSlots = 0;
  // Units taken so far with their followers; once they fill the session nothing more is built
  // (a session over a big bank otherwise built exercises for every word, 2026-12-15).
  let planned = 0;
  const full = () => planned >= input.size;
  const take = (u: Unit) => {
    for (const k of keysOf(u)) used.add(k);
    out.push(u);
    planned++;
    if (u.kind === 'word') wordSlots += u.state === undefined ? 2 : 1;
  };
  const relatedOf = (u: Unit): Unit[] => {
    const w = u.direction === 'es-ru' ? byId.word.get(u.id) : undefined;
    if (!w) return [];
    const free = itemKeys(related(w))
      .flatMap((k) => unitsOfItem.get(k) ?? [])
      .filter((c) => !used.has(unitKey(c)));
    const chosen = pickRelated(free, input);
    for (const c of chosen) used.add(unitKey(c));
    planned += chosen.length;
    return chosen;
  };
  const words = ordered.filter((u) => u.kind === 'word');
  // Words up to their share (the last may overshoot; the session is cut below), each with its
  // related tasks; then grammar and verbs; then more words if room is left.
  for (const u of words) {
    if (wordSlots >= wordBudget || full()) break;
    take(u);
    followers.set(unitKey(u), relatedOf(u));
  }
  for (const u of ordered) {
    if (full()) break;
    if (u.kind !== 'word' && !keysOf(u).some((k) => used.has(k))) take(u);
  }
  for (const u of words) {
    if (full()) break;
    if (!used.has(unitKey(u))) {
      take(u);
      followers.set(unitKey(u), relatedOf(u));
    }
  }
  const exercises = withMatchRounds(withLearnCards(out, all, byId, followers), input);
  return { practice, exercises: exercises.slice(0, input.size) };
};

const groupBy = <T>(xs: readonly T[], key: (x: T) => string): Map<string, T[]> => {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
};
const unitKey = (u: Unit) => `${u.kind}:${String(u.id)}:${u.direction}`;
/** The progress keys a unit asks: a table asks each of its persons. */
const keysOf = (u: Unit) => (u.table ?? [u]).map(unitKey);
const uniqueById = <T extends { id: number }>(xs: T[]): T[] => [
  ...new Map(xs.map((x) => [x.id, x])).values(),
];

const KINDS_BY_MODE: Record<Exclude<Mode, 'learn' | 'match' | 'mixed'>, readonly ItemKind[]> = {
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
  if (input.mode === 'mixed') return mixedSession(input);
  const picked = pickUnits(input, unitsOf(input, KINDS_BY_MODE[input.mode], false));
  const exercises: Exercise[] = [];
  for (const u of input.mode === 'verbs' ? withTables(picked.units) : picked.units) {
    if (exercises.length >= input.size) break;
    const e = exerciseFor(u, input, byId);
    if (e) exercises.push(e);
  }
  return { practice: picked.practice, exercises };
};

/** The whole material of an app: what a session is built from (the Worker and the offline app). */
export interface Bank {
  words: readonly Word[];
  grammar: readonly Grammar[];
  verbs: readonly Verb[];
}

/**
 * The material part of `SessionInput` for the chosen topics (R6): their words, grammar and verbs;
 * the whole bank for distractors; and in Mixed every grammar item and verb, so a word's related
 * tasks come along from any topic. One rule for the Worker and the Android app offline (R20).
 */
export const materialFor = (
  bank: Bank,
  topics: readonly number[],
  mode: Mode,
): Pick<SessionInput, 'words' | 'grammar' | 'verbs' | 'bank' | 'related'> => {
  const chosen = new Set(topics);
  const inChosen = (x: { topicId: number | null }) => x.topicId !== null && chosen.has(x.topicId);
  return {
    words: bank.words.filter(inChosen),
    grammar: bank.grammar.filter(inChosen),
    verbs: bank.verbs.filter(inChosen),
    bank: bank.words,
    ...(mode === 'mixed' ? { related: { grammar: bank.grammar, verbs: bank.verbs } } : {}),
  };
};
