/** Default AI prompts per kind (R3). Seeded into D1 once; the learner edits them on the admin page. */
import type { Kind } from './schemas.ts';
import { jsonSchemaFor } from './schemas.ts';

const COMMON = `I am learning Spanish (level A1) from a student's book; my native language is Russian.
Topic: <TOPIC NAME>
Material (a page of the book, my homework, or a word list):
<PASTE HERE>

Return ONLY valid JSON, no comments and no markdown fences, exactly matching the JSON Schema below:
an object with one key "items".`;

export const DEFAULT_PROMPTS: Record<Kind, string> = {
  words: `${COMMON}

Task: extract the vocabulary of this topic that an A1 learner needs.
- One item per word or fixed phrase.
- EVERY noun MUST start with its definite article: "el libro", "la mesa", "los padres", "las gafas".
  Never a bare noun ("libro" is wrong). A noun for both genders gets both: "el/la estudiante".
  Watch the exceptions: "el agua", "el día", "la mano", "el problema".
  Verbs, adjectives, adverbs and phrases have no article.
- "ru": the most common Russian translation; several meanings separated by ", ".
- "note" only when useful: irregular plural, gender trap, a very short example.
- No duplicates: each Spanish word appears once (put several meanings in one "ru"). 15–40 items.`,
  grammar: `${COMMON}

Task: write fill-the-gap exercises for the grammar of this topic.
- Each "sentence" is a natural A1 Spanish sentence with exactly one gap "___".
- "answer" is the only correct insertion; "wrong" holds 2–4 plausible mistakes a learner makes
  (wrong person, wrong ser/estar, wrong article, …), all different from the answer.
- "hint": the Russian translation of the full sentence. "explanation": the rule in one short Russian sentence.
- 15–30 items, varied, using the topic's vocabulary.`,
  verbs: `${COMMON}

Task: list the irregular verbs of this topic with their full conjugation.
- One item per verb and tense ("presente", "indefinido", "imperfecto", "perfecto", "futuro", "condicional").
- "forms" holds all six persons: yo, tu (tú), el (él/ella/usted), nosotros, vosotros, ellos (ellos/ellas/ustedes).
- For "perfecto" write the full form ("he tenido").
- "ru": the Russian infinitive.`,
};

/**
 * Earlier defaults, by kind. A stored prompt still equal to one of them was never edited by the
 * learner, so it is upgraded to the current default (an edited prompt is kept).
 */
export const PREVIOUS_PROMPTS: Record<Kind, readonly string[]> = {
  // Before 2026-12-14: nouns' articles and duplicates were only asked for in passing.
  words: [
    `${COMMON}

Task: extract the vocabulary of this topic that an A1 learner needs.
- One item per word or fixed phrase; nouns with their article ("el libro", "la mesa").
- "ru": the most common Russian translation; several meanings separated by ", ".
- "note" only when useful: irregular plural, gender trap, a very short example.
- No duplicates. 15–40 items.`,
  ],
  grammar: [],
  verbs: [],
};

/** What the "copy prompt + schema" button copies. */
export const promptWithSchema = (prompt: string, kind: Kind): string =>
  `${prompt}\n\nJSON Schema:\n${jsonSchemaFor(kind)}\n`;
