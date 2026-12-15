/** Default AI prompts per kind (R3). Seeded into D1 once; the learner edits them on the admin page. */
import { type Language, type LanguageCode, SPANISH } from './language.ts';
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

const PL_COMMON = `I am learning Polish (level A1) from a student's book; my native language is Russian.
Topic: <TOPIC NAME>
Material (a page of the book, my homework, or a word list):
<PASTE HERE>

Return ONLY valid JSON, no comments and no markdown fences, exactly matching the JSON Schema below:
an object with one key "items".`;

/** The Polish prompts (user, 2026-12-15: a Polish instance, ADR 0003). */
const PL_TASKS: Record<Kind, string> = {
  words: `${PL_COMMON}

Task: extract the vocabulary of this topic that an A1 learner needs.
- One item per word or fixed phrase, in its dictionary form: nouns in the nominative singular
  ("książka"; plural only for plural-only nouns: "drzwi", "okulary"), verbs in the infinitive.
- "ru": the most common Russian translation; several meanings separated by ", ".
- "note" when useful: the gender of a noun whose gender differs from Russian or is not obvious
  ("м. р.", "ж. р.", "ср. р."), an irregular form, a very short example.
- No duplicates: each Polish word appears once (put several meanings in one "ru"). 15–40 items.`,
  grammar: `${PL_COMMON}

Task: write fill-the-gap exercises for the grammar of this topic.
- Each "sentence" is a natural A1 Polish sentence with exactly one gap "___".
- "answer" is the only correct insertion; "wrong" holds 2–4 plausible mistakes a learner makes
  (wrong case, wrong person, wrong gender ending, wrong aspect, …), all different from the answer.
- "hint": the Russian translation of the full sentence. "explanation": the rule in one short Russian sentence.
- 15–30 items, varied, using the topic's vocabulary.`,
  verbs: `${PL_COMMON}

Task: list the verbs of this topic with their full conjugation (irregular and the most useful ones).
- One item per verb and tense ("terazniejszy", "przeszly", "przyszly").
- "forms" holds all six persons: ja, ty, on (on/ona/ono), my, wy, oni (oni/one).
- "przeszly": the masculine forms ("byłem", "byłeś", "był", "byliśmy", "byliście", "byli").
- "przyszly": the full form ("będę robić"; for a perfective verb its simple future: "zrobię").
- "ru": the Russian infinitive.`,
};

/** Polish example items (the AI's shape: words come as "pl"); a test parses each one. */
export const PL_PROMPT_EXAMPLES: Record<Kind, readonly object[]> = {
  words: [
    { pl: 'książka', ru: 'книга' },
    { pl: 'dom', ru: 'дом' },
    { pl: 'ulica', ru: 'улица', note: 'ж. р.' },
    { pl: 'okulary', ru: 'очки', note: 'только мн. ч.' },
    { pl: 'mówić', ru: 'говорить' },
    { pl: 'Jak się masz?', ru: 'Как дела?' },
  ],
  grammar: [
    {
      sentence: 'Ja ___ z Rosji.',
      answer: 'jestem',
      wrong: ['jest', 'jesteś', 'są'],
      hint: 'Я из России.',
      explanation: 'Глагол być: ja jestem.',
    },
    {
      sentence: 'Nie mam ___.',
      answer: 'samochodu',
      wrong: ['samochód', 'samochodem', 'samochodzie'],
      hint: 'У меня нет машины.',
      explanation: 'После отрицания nie mam — родительный падеж (dopełniacz).',
    },
  ],
  verbs: [
    {
      infinitive: 'być',
      ru: 'быть',
      tense: 'terazniejszy',
      forms: { ja: 'jestem', ty: 'jesteś', on: 'jest', my: 'jesteśmy', wy: 'jesteście', oni: 'są' },
    },
  ],
};

const EXAMPLES: Record<LanguageCode, Record<Kind, readonly object[]>> = {
  es: PROMPT_EXAMPLES,
  pl: PL_PROMPT_EXAMPLES,
};
const LANG_TASKS: Record<LanguageCode, Record<Kind, string>> = { es: TASKS, pl: PL_TASKS };

const example = (kind: Kind, lang: Language): string =>
  `Example of the expected output (the shape only; use the material above, not these words):
{"items": [
${EXAMPLES[lang.code][kind].map((i) => `  ${JSON.stringify(i)}`).join(',\n')}
]}`;

/** The default prompts of a language: its task, then examples. */
export const defaultPrompts = (lang: Language): Record<Kind, string> => ({
  words: `${LANG_TASKS[lang.code].words}\n\n${example('words', lang)}`,
  grammar: `${LANG_TASKS[lang.code].grammar}\n\n${example('grammar', lang)}`,
  verbs: `${LANG_TASKS[lang.code].verbs}\n\n${example('verbs', lang)}`,
});

export const DEFAULT_PROMPTS: Record<Kind, string> = defaultPrompts(SPANISH);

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

/** Earlier defaults of a language (Polish has none yet). */
export const previousPrompts = (lang: Language): Record<Kind, readonly string[]> =>
  lang.code === 'es' ? PREVIOUS_PROMPTS : { words: [], grammar: [], verbs: [] };

/** What the "copy prompt + schema" button copies. */
export const promptWithSchema = (prompt: string, kind: Kind, lang: Language = SPANISH): string =>
  `${prompt}\n\nJSON Schema:\n${jsonSchemaFor(kind, lang)}\n`;
