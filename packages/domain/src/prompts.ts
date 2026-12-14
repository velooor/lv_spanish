/** Default AI prompts per kind (R3). Seeded into D1 once; the learner edits them on the admin page. */
import type { ImportItems, Kind } from './schemas.ts';
import { jsonSchemaFor } from './schemas.ts';

const COMMON = `I am learning Spanish (level A1) from a student's book; my native language is Russian.
Topic: <TOPIC NAME>
Material (a page of the book, my homework, or a word list):
<PASTE HERE>

Return ONLY valid JSON, no comments and no markdown fences, exactly matching the JSON Schema below:
an object with one key "items".`;

/** The task of each prompt; the defaults add examples (below). */
const TASKS: Record<Kind, string> = {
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
 * Example items per kind (user, 2026-12-14: "prompts should also have some examples"). They show the
 * exact shape the schema wants; a test checks that each one passes the import schema.
 */
export const PROMPT_EXAMPLES: ImportItems = {
  words: [
    { es: 'el libro', ru: 'книга' },
    { es: 'la mano', ru: 'рука (кисть)', note: 'f., несмотря на -o' },
    { es: 'el/la estudiante', ru: 'студент, студентка' },
    { es: 'las gafas', ru: 'очки', note: 'только мн. ч.' },
    { es: 'hablar', ru: 'говорить' },
    { es: '¿Qué tal?', ru: 'Как дела?' },
  ],
  grammar: [
    {
      sentence: 'Yo ___ de Rusia.',
      answer: 'soy',
      wrong: ['estoy', 'es', 'eres'],
      hint: 'Я из России.',
      explanation: 'Происхождение — глагол ser: yo soy.',
    },
    {
      sentence: 'Madrid ___ en el centro de España.',
      answer: 'está',
      wrong: ['es', 'hay', 'están'],
      hint: 'Мадрид находится в центре Испании.',
      explanation: 'Местоположение — глагол estar.',
    },
  ],
  verbs: [
    {
      infinitive: 'tener',
      ru: 'иметь',
      tense: 'presente',
      forms: {
        yo: 'tengo',
        tu: 'tienes',
        el: 'tiene',
        nosotros: 'tenemos',
        vosotros: 'tenéis',
        ellos: 'tienen',
      },
    },
  ],
};

const example = (kind: Kind): string =>
  `Example of the expected output (the shape only; use the material above, not these words):
{"items": [
${PROMPT_EXAMPLES[kind].map((i) => `  ${JSON.stringify(i)}`).join(',\n')}
]}`;

export const DEFAULT_PROMPTS: Record<Kind, string> = {
  words: `${TASKS.words}\n\n${example('words')}`,
  grammar: `${TASKS.grammar}\n\n${example('grammar')}`,
  verbs: `${TASKS.verbs}\n\n${example('verbs')}`,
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
  grammar: [TASKS.grammar],
  verbs: [TASKS.verbs],
};

/** What the "copy prompt + schema" button copies. */
export const promptWithSchema = (prompt: string, kind: Kind): string =>
  `${prompt}\n\nJSON Schema:\n${jsonSchemaFor(kind)}\n`;
