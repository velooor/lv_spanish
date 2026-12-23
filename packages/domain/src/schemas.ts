/** zod schemas: AI imports (R2), their JSON Schema (R3) and API bodies (docs/API.md). */
import { z } from 'zod';
import { isDay } from './dates.ts';
import { type Language, SPANISH } from './language.ts';
import { WORD_TYPES } from './model.ts';

/** The sections of one import file (R2): words, grammar and verbs together (user, 2026-12-16). */
export const KINDS = ['words', 'grammar', 'verbs'] as const;
export type Kind = (typeof KINDS)[number];

const text = (max: number) => z.string().trim().min(1).max(max);

const wordTypeSchema = z
  .enum(WORD_TYPES)
  .describe('What kind of word it is; a fixed expression of several words is "phrase"');

/** A word typed by hand (R4): the type is optional there. */
export const wordFieldsSchema = z.strictObject({
  es: text(200).describe('Spanish word or phrase, with the article for nouns: "el libro"'),
  ru: text(200).describe('Russian translation'),
  type: wordTypeSchema.optional(),
  note: text(300).optional().describe('Optional: gender, plural, a short example'),
});

/** A word from the AI: the type is required (user, 2026-12-16: same-type options). */
export const wordItemSchema = wordFieldsSchema.extend({ type: wordTypeSchema });

/** Polish words come as "pl" in the AI's JSON and are stored like every word (`es`, ADR 0003). */
const polishWordItemSchema = z
  .strictObject({
    pl: text(200).describe('Polish word or phrase in its dictionary form: "książka", "mówić"'),
    ru: text(200).describe('Russian translation'),
    type: wordTypeSchema,
    note: text(300)
      .optional()
      .describe('Optional: gender (м. р., ж. р., ср. р.), an irregular form, a short example'),
  })
  .transform(({ pl, ...rest }) => ({ es: pl, ...rest }));

const grammarItemSchemaFor = (lang: Language) =>
  z
    .strictObject({
      sentence: text(300).describe(`${lang.name} sentence with exactly one gap written as ___`),
      answer: text(100).describe('The correct insertion for the gap'),
      wrong: z
        .array(text(100))
        .min(2)
        .max(4)
        .describe('2–4 plausible wrong insertions, all different from the answer'),
      hint: text(300).optional().describe('Optional Russian translation of the sentence'),
      explanation: text(500).optional().describe('Optional short rule, in Russian'),
    })
    .refine((g) => g.sentence.split('___').length === 2, {
      error: 'The sentence needs exactly one gap ___',
      path: ['sentence'],
    })
    .refine((g) => !g.wrong.includes(g.answer), {
      error: 'A wrong option equals the answer',
      path: ['wrong'],
    });
export const grammarItemSchema = grammarItemSchemaFor(SPANISH);

const VERB_TEXT: Record<Language['code'], { infinitive: string; forms: string }> = {
  es: {
    infinitive: 'Spanish infinitive, e.g. "tener"',
    forms: 'The six forms: yo, tú, él/ella/usted, nosotros, vosotros, ellos/ellas/ustedes',
  },
  pl: {
    infinitive: 'Polish infinitive, e.g. "mieć"',
    forms: 'The six forms: ja, ty, on/ona/ono, my, wy, oni/one',
  },
};

const verbItemSchemaFor = (lang: Language) =>
  z.strictObject({
    infinitive: text(60).describe(VERB_TEXT[lang.code].infinitive),
    ru: text(100).describe('Russian meaning, e.g. "иметь"'),
    tense: z.enum(lang.tenses),
    forms: z
      .strictObject(Object.fromEntries(lang.persons.map((p) => [p, text(60)])))
      .describe(VERB_TEXT[lang.code].forms),
  });
export const verbItemSchema = verbItemSchemaFor(SPANISH);

export type WordItem = z.input<typeof wordFieldsSchema>;
export type GrammarItem = z.infer<typeof grammarItemSchema>;
/** A verb of any language: `tense` is one of its tenses, `forms` keyed by its persons. */
export interface VerbItem {
  infinitive: string;
  ru: string;
  tense: string;
  forms: Record<string, string>;
}
/** One import file, every section present (an empty one when the file has none). */
export interface ImportItems {
  words: WordItem[];
  grammar: GrammarItem[];
  verbs: VerbItem[];
}

const MAX_ITEMS = 500;

/**
 * The file an AI returns (R2, user 2026-12-16: one JSON, one prompt, one schema):
 * `{ "words": [...], "grammar": [...], "verbs": [...] }`, each section optional, at least one item.
 */
export const importFileSchema = (lang: Language = SPANISH) =>
  z
    .strictObject({
      words: z
        .array(lang.code === 'pl' ? polishWordItemSchema : wordItemSchema)
        .max(MAX_ITEMS)
        .optional()
        .describe('Vocabulary of the topic'),
      grammar: z
        .array(grammarItemSchemaFor(lang))
        .max(MAX_ITEMS)
        .optional()
        .describe('Fill-the-gap exercises on the grammar of the topic'),
      verbs: z
        .array(verbItemSchemaFor(lang))
        .max(MAX_ITEMS)
        .optional()
        .describe('Verbs with their full conjugation, one item per verb and tense'),
    })
    .refine((f) => KINDS.some((k) => (f[k]?.length ?? 0) > 0), {
      error: 'Nothing to import: "words", "grammar" and "verbs" are all missing or empty',
    });

/** The JSON Schema text given to the AI and stored in D1 (R3). */
export const jsonSchemaFor = (lang: Language = SPANISH): string =>
  JSON.stringify(
    {
      title: `lv_${lang.name.toLowerCase()} materials import`,
      ...z.toJSONSchema(importFileSchema(lang), { io: 'input', unrepresentable: 'any' }),
    },
    null,
    2,
  );

export interface Issue {
  path: string;
  message: string;
}

export const toIssues = (error: z.ZodError): Issue[] =>
  error.issues.map((i) => ({ path: i.path.map(String).join('.') || '(root)', message: i.message }));

export type ParseResult<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

/** Parse pasted text: `{ "words": [...], "grammar": [...], "verbs": [...] }`. */
export const parseImport = (raw: string, lang: Language = SPANISH): ParseResult<ImportItems> => {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, issues: [{ path: '(json)', message: (e as Error).message }] };
  }
  const r = importFileSchema(lang).safeParse(data);
  return r.success
    ? {
        ok: true,
        value: {
          words: r.data.words ?? [],
          grammar: r.data.grammar ?? [],
          verbs: r.data.verbs ?? [],
        },
      }
    : { ok: false, issues: toIssues(r.error) };
};

/** A short label for previews and duplicate lists. */
export const itemLabel = (kind: Kind, item: WordItem | GrammarItem | VerbItem): string => {
  if (kind === 'words') {
    const w = item as WordItem;
    return `${w.es} — ${w.ru}`;
  }
  if (kind === 'grammar') {
    const g = item as GrammarItem;
    return g.sentence.replace('___', `[${g.answer}]`);
  }
  const v = item as VerbItem;
  return `${v.infinitive} (${v.tense})`;
};

// ---- API bodies (docs/API.md) ----

const id = z.coerce.number().int().positive();
export const daySchema = z.string().refine(isDay, 'Expected YYYY-MM-DD');

export const topicCreateSchema = z.strictObject({ title: text(120) });
export const topicPatchSchema = z.strictObject({
  title: text(120).optional(),
  position: z.number().int().min(0).optional(),
});
export const wordCreateSchema = wordFieldsSchema.extend({ topicId: id.nullable().optional() });
/** Edit a word: the same fields; a missing note or type clears it. */
export const wordUpdateSchema = wordFieldsSchema.extend({ topicId: id.nullable() });
/** `POST /api/import`: the pasted file's sections, checked against `importFileSchema` there. */
export const importBodySchema = z.strictObject({
  topicId: id,
  words: z.array(z.unknown()).max(MAX_ITEMS).optional(),
  grammar: z.array(z.unknown()).max(MAX_ITEMS).optional(),
  verbs: z.array(z.unknown()).max(MAX_ITEMS).optional(),
  dryRun: z.boolean().optional(),
});
export const promptPutSchema = z.strictObject({ text: z.string().trim().min(1).max(20000) });

export const MODES = ['mixed', 'learn', 'test', 'match', 'grammar', 'verbs'] as const;
export type Mode = (typeof MODES)[number];

export const sessionQuerySchema = z.object({
  topics: z
    .string()
    .regex(/^\d+(,\d+)*$/)
    .transform((s) => s.split(',').map(Number)),
  mode: z.enum(MODES).default('mixed'),
  today: daySchema,
  size: z.coerce.number().int().min(1).max(60).default(20),
  /** The lesson's number in this mode (every 6th is a repeat lesson; user, 2026-12-23). */
  lesson: z.coerce.number().int().min(1).max(1_000_000).default(1),
});

export const ITEM_KINDS = ['word', 'grammar', 'verb'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const answerSchema = z.strictObject({
  kind: z.enum(ITEM_KINDS),
  itemId: z.number().int().positive(),
  direction: z.string().regex(/^(es-ru|ru-es|gap|p[0-5])$/),
  correct: z.boolean(),
});
export type Answer = z.infer<typeof answerSchema>;
export const answersBodySchema = z.strictObject({
  today: daySchema,
  answers: z.array(answerSchema).min(1).max(100),
  /** The Android app's batch id (R20): a batch sent again counts once. */
  id: z
    .string()
    .regex(/^[\w-]{8,64}$/)
    .optional(),
});
