/**
 * The default AI prompt (R3): one per language, for one JSON with words, grammar and verbs together
 * (user, 2026-12-16: "one prompt, one schema"). Seeded into D1 once; admins edit it on the admin page.
 */
import { type Language, type LanguageCode, SPANISH } from './language.ts';
import { jsonSchemaFor } from './schemas.ts';
import { WORD_TYPES } from './model.ts';

const TYPES = WORD_TYPES.map((t) => `"${t}"`).join(', ');

const SPANISH_TASK = `I am learning Spanish (level A1) from a student's book; my native language is Russian.
Topic: <TOPIC NAME>
Material (a page of the book, my homework, or a word list):
<PASTE HERE>

Return ONLY valid JSON, no comments and no markdown fences, exactly matching the JSON Schema below:
one object with up to three keys, "words", "grammar" and "verbs". Fill every section the material
gives something for; leave out a section only when there is really nothing for it.

"words": the vocabulary of this topic that an A1 learner needs.
- One item per word or fixed phrase.
- EVERY noun MUST start with its definite article: "el libro", "la mesa", "los padres", "las gafas".
  Never a bare noun ("libro" is wrong). A noun for both genders gets both: "el/la estudiante".
  Watch the exceptions: "el agua", "el día", "la mano", "el problema".
  Verbs, adjectives, adverbs and phrases have no article.
- "type": one of ${TYPES}. A fixed expression of several words ("¿Qué tal?", "por favor") is "phrase".
- "ru": the most common Russian translation; several meanings separated by ", ".
- "note" only when useful: irregular plural, gender trap, a very short example.
- No duplicates: each Spanish word appears once (put several meanings in one "ru"). 15–40 items.

"grammar": fill-the-gap exercises for the grammar of this topic.
- Each "sentence" is a natural A1 Spanish sentence with exactly one gap "___".
- "answer" is the only correct insertion; "wrong" holds 2–4 plausible mistakes a learner makes
  (wrong person, wrong ser/estar, wrong article, …), all different from the answer and of the same
  kind as the answer (a verb form for a verb form, an article for an article).
- "hint": the Russian translation of the full sentence. "explanation": the rule in one short Russian sentence.
- 15–30 items, varied, using the topic's vocabulary.

"verbs": the irregular verbs of this topic with their full conjugation.
- One item per verb and tense ("presente", "indefinido", "imperfecto", "perfecto", "futuro", "condicional").
- "forms" holds all six persons: yo, tu (tú), el (él/ella/usted), nosotros, vosotros, ellos (ellos/ellas/ustedes).
- For "perfecto" write the full form ("he tenido").
- "ru": the Russian infinitive.`;

const POLISH_TASK = `I am learning Polish (level A1) from a student's book; my native language is Russian.
Topic: <TOPIC NAME>
Material (a page of the book, my homework, or a word list):
<PASTE HERE>

Return ONLY valid JSON, no comments and no markdown fences, exactly matching the JSON Schema below:
one object with up to three keys, "words", "grammar" and "verbs". Fill every section the material
gives something for; leave out a section only when there is really nothing for it.

"words": the vocabulary of this topic that an A1 learner needs.
- One item per word or fixed phrase, in its dictionary form: nouns in the nominative singular
  ("książka"; plural only for plural-only nouns: "drzwi", "okulary"), verbs in the infinitive.
- "type": one of ${TYPES}. A fixed expression of several words ("Jak się masz?", "proszę bardzo") is "phrase".
- "ru": the most common Russian translation; several meanings separated by ", ".
- "note" when useful: the gender of a noun whose gender differs from Russian or is not obvious
  ("м. р.", "ж. р.", "ср. р."), an irregular form, a very short example.
- No duplicates: each Polish word appears once (put several meanings in one "ru"). 15–40 items.

"grammar": fill-the-gap exercises for the grammar of this topic.
- Each "sentence" is a natural A1 Polish sentence with exactly one gap "___".
- "answer" is the only correct insertion; "wrong" holds 2–4 plausible mistakes a learner makes
  (wrong case, wrong person, wrong gender ending, wrong aspect, …), all different from the answer
  and of the same kind as the answer (a form of the same word, a verb form for a verb form).
- "hint": the Russian translation of the full sentence. "explanation": the rule in one short Russian sentence.
- 15–30 items, varied, using the topic's vocabulary.

"verbs": the verbs of this topic with their full conjugation (irregular and the most useful ones).
- One item per verb and tense ("terazniejszy", "przeszly", "przyszly").
- "forms" holds all six persons: ja, ty, on (on/ona/ono), my, wy, oni (oni/one).
- "przeszly": the masculine forms ("byłem", "byłeś", "był", "byliśmy", "byliście", "byli").
- "przyszly": the full form ("będę robić"; for a perfective verb its simple future: "zrobię").
- "ru": the Russian infinitive.`;

/**
 * The example at the end of each prompt (user, 2026-12-14: "prompts should also have some
 * examples"): the exact shape the schema wants, in the AI's form (Polish words come as "pl"). A test
 * checks that each one passes the import schema.
 */
export const PROMPT_EXAMPLES: Readonly<Record<LanguageCode, object>> = {
  es: {
    words: [
      { es: 'el libro', ru: 'книга', type: 'noun' },
      { es: 'la mano', ru: 'рука (кисть)', type: 'noun', note: 'f., несмотря на -o' },
      { es: 'el/la estudiante', ru: 'студент, студентка', type: 'noun' },
      { es: 'hablar', ru: 'говорить', type: 'verb' },
      { es: 'grande', ru: 'большой', type: 'adjective' },
      { es: '¿Qué tal?', ru: 'Как дела?', type: 'phrase' },
    ],
    grammar: [
      {
        sentence: 'Yo ___ de Rusia.',
        answer: 'soy',
        wrong: ['estoy', 'es', 'eres'],
        hint: 'Я из России.',
        explanation: 'Происхождение — глагол ser: yo soy.',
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
  },
  pl: {
    words: [
      { pl: 'książka', ru: 'книга', type: 'noun' },
      { pl: 'ulica', ru: 'улица', type: 'noun', note: 'ж. р.' },
      { pl: 'okulary', ru: 'очки', type: 'noun', note: 'только мн. ч.' },
      { pl: 'mówić', ru: 'говорить', type: 'verb' },
      { pl: 'duży', ru: 'большой', type: 'adjective' },
      { pl: 'Jak się masz?', ru: 'Как дела?', type: 'phrase' },
    ],
    grammar: [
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
        forms: {
          ja: 'jestem',
          ty: 'jesteś',
          on: 'jest',
          my: 'jesteśmy',
          wy: 'jesteście',
          oni: 'są',
        },
      },
    ],
  },
};

const TASKS: Readonly<Record<LanguageCode, string>> = { es: SPANISH_TASK, pl: POLISH_TASK };

/** The default prompt of a language: its task, then the example. */
export const defaultPrompt = (lang: Language): string =>
  `${TASKS[lang.code]}

Example of the expected output (the shape only; use the material above, not these words):
${JSON.stringify(PROMPT_EXAMPLES[lang.code], null, 1)}`;

export const DEFAULT_PROMPT: string = defaultPrompt(SPANISH);

/**
 * Earlier defaults per language. A stored prompt still equal to one of them was never edited, so it
 * is upgraded to the current default (an edited prompt is kept). Empty since the one combined prompt
 * replaced the three per-kind ones (2026-12-16; migration 0005 dropped those).
 */
export const PREVIOUS_PROMPTS: Readonly<Record<LanguageCode, readonly string[]>> = {
  es: [],
  pl: [],
};

/** What the "copy prompt + schema" button copies. */
export const promptWithSchema = (prompt: string, lang: Language = SPANISH): string =>
  `${prompt}\n\nJSON Schema:\n${jsonSchemaFor(lang)}\n`;
