/** Stored items as the API returns them, and the progress key (docs/ARCHITECTURE.md § Database). */
import type { ItemKind } from './schemas.ts';
import type { ReviewState } from './srs.ts';

export interface Word {
  id: number;
  es: string;
  ru: string;
  note: string | null;
  topicId: number | null;
}

export interface Grammar {
  id: number;
  topicId: number | null;
  sentence: string;
  answer: string;
  wrong: string[];
  hint: string | null;
  explanation: string | null;
}

export interface Verb {
  id: number;
  topicId: number | null;
  infinitive: string;
  ru: string;
  /** One of the language's tenses (`Language.tenses`). */
  tense: string;
  /** Six forms in the language's person order (yo … ellos, ja … oni). */
  forms: string[];
}

export type Direction = 'es-ru' | 'ru-es' | 'gap' | `p${0 | 1 | 2 | 3 | 4 | 5}`;

export const progressKey = (kind: ItemKind, itemId: number, direction: string): string =>
  `${kind}:${String(itemId)}:${direction}`;

/** Progress rows keyed by `progressKey`. */
export type ProgressMap = ReadonlyMap<string, ReviewState>;

export const WORD_DIRECTIONS = ['es-ru', 'ru-es'] as const;
export const VERB_DIRECTIONS = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'] as const;
