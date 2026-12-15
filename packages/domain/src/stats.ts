/** Per-topic statistics (R8). An item's level is its weakest direction. */
import type { Day } from './dates.ts';
import { type ProgressMap, progressKey, VERB_DIRECTIONS, WORD_DIRECTIONS } from './model.ts';
import type { ItemKind } from './schemas.ts';
import { isDue, levelOf, type ReviewState, STRUGGLING_LAPSES } from './srs.ts';

export interface Counts {
  total: number;
  new: number;
  learning: number;
  known: number;
  due: number;
  struggling: number;
}

export interface StatItem {
  kind: ItemKind;
  id: number;
  topicId: number | null;
}

const DIRECTIONS: Record<ItemKind, readonly string[]> = {
  word: WORD_DIRECTIONS,
  grammar: ['gap'],
  verb: VERB_DIRECTIONS,
};

export const emptyCounts = (): Counts => ({
  total: 0,
  new: 0,
  learning: 0,
  known: 0,
  due: 0,
  struggling: 0,
});

const addItem = (c: Counts, states: (ReviewState | undefined)[], today: Day): void => {
  c.total++;
  const seen = states.filter((s) => s !== undefined);
  if (seen.length === 0) {
    c.new++;
    return;
  }
  const weakest = states.some((s) => s === undefined)
    ? 'learning'
    : states.map(levelOf).includes('learning')
      ? 'learning'
      : 'known';
  c[weakest]++;
  if (seen.some((s) => isDue(s, today))) c.due++;
  if (seen.some((s) => s.lapses >= STRUGGLING_LAPSES)) c.struggling++;
};

/** Counts per topic id (`null` = without topic) and in total. */
export const computeStats = (
  items: readonly StatItem[],
  progress: ProgressMap,
  today: Day,
): { byTopic: Map<number | null, Counts>; total: Counts } => {
  const byTopic = new Map<number | null, Counts>();
  const total = emptyCounts();
  for (const it of items) {
    const states = DIRECTIONS[it.kind].map((d) => progress.get(progressKey(it.kind, it.id, d)));
    const c = byTopic.get(it.topicId) ?? emptyCounts();
    byTopic.set(it.topicId, c);
    addItem(c, states, today);
    addItem(total, states, today);
  }
  return { byTopic, total };
};

/** How many answers and how many right. */
export interface Tally {
  answers: number;
  correct: number;
}

export interface StatsReport {
  topics: ({ id: number | null; title: string } & Counts)[];
  total: Counts;
  today: Tally;
  accuracy: number | null;
}

/** The items of a bank as `computeStats` counts them. */
export const statItemsOf = (bank: {
  words: readonly { id: number; topicId: number | null }[];
  grammar: readonly { id: number; topicId: number | null }[];
  verbs: readonly { id: number; topicId: number | null }[];
}): StatItem[] => [
  ...bank.words.map((w) => ({ kind: 'word' as const, id: w.id, topicId: w.topicId })),
  ...bank.grammar.map((g) => ({ kind: 'grammar' as const, id: g.id, topicId: g.topicId })),
  ...bank.verbs.map((v) => ({ kind: 'verb' as const, id: v.id, topicId: v.topicId })),
];

/**
 * The Progress screen's numbers (R8): per topic in order, "Без темы" last when it has items, the
 * day's answers and the all-time accuracy. One rule for the Worker and the offline app (R20).
 */
export const statsReport = (input: {
  topics: readonly { id: number; title: string }[];
  items: readonly StatItem[];
  progress: ProgressMap;
  today: Day;
  day: Tally;
  all: Tally;
}): StatsReport => {
  const { byTopic, total } = computeStats(input.items, input.progress, input.today);
  const topics = input.topics.map((t) => ({
    id: t.id,
    title: t.title,
    ...(byTopic.get(t.id) ?? emptyCounts()),
  }));
  const none = byTopic.get(null);
  return {
    topics: none ? [...topics, { id: null, title: 'Без темы', ...none }] : topics,
    total,
    today: input.day,
    accuracy: input.all.answers > 0 ? input.all.correct / input.all.answers : null,
  };
};
