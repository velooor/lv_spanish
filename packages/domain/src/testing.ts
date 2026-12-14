/** Fixtures shared by the domain tests (and the API tests). */
import type { Grammar, Verb, Word } from './model.ts';

export const TODAY = '2026-12-14';

export const word = (id: number, topicId: number | null = 1): Word => ({
  id,
  es: `es${String(id)}`,
  ru: `ru${String(id)}`,
  note: null,
  topicId,
});

export const words = (n: number, topicId: number | null = 1, from = 1): Word[] =>
  Array.from({ length: n }, (_, i) => word(from + i, topicId));

export const grammar = (id: number): Grammar => ({
  id,
  topicId: 1,
  sentence: `Yo ___ ${String(id)}.`,
  answer: 'soy',
  wrong: ['estoy', 'es', 'eres'],
  hint: 'Я …',
  explanation: 'ser',
});

export const verb = (id: number): Verb => ({
  id,
  topicId: 1,
  infinitive: 'tener',
  ru: 'иметь',
  tense: 'presente',
  forms: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
});
