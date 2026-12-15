/** zod schemas: AI imports (R2), their JSON Schema (R3) and API bodies (docs/API.md). */
import { z } from 'zod';
import { isDay } from './dates.ts';
import { type Language, SPANISH } from './language.ts';

export const KINDS = ['words', 'grammar', 'verbs'] as const;
export type Kind = (typeof KINDS)[number];
export const kindSchema = z.enum(KINDS);

const text = (max: number) => z.string().trim().min(1).max(max);

export const wordItemSchema = z.strictObject({
  es: text(200).describe('Spanish word or phrase, with the article for nouns: "el libro"'),
  ru: text(200).describe('Russian translation'),
  note: text(300).optional().describe('Optional: gender, plural, a short example'),
});

/** Polish words come as "pl" in the AI's JSON and are stored like every word (`es`, ADR 0003). */
const polishWordItemSchema = z
  .strictObject({
    pl: text(200).describe('Polish word or phrase in its dictionary form: "książka", "mówić"'),
    ru: text(200).describe('Russian translation'),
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

export type WordItem = z.infer<typeof wordItemSchema>;
export type GrammarItem = z.infer<typeof grammarItemSchema>;
/** A verb of any language: `tense` is one of its tenses, `forms` keyed by its persons. */
export interface VerbItem {
  infinitive: string;
  ru: string;
  tense: string;
  forms: Record<string, string>;
}
export interface ImportItems {
  words: WordItem[];
  grammar: GrammarItem[];
  verbs: VerbItem[];
}

const itemSchemaFor = (kind: Kind, lang: Language) => {
  if (kind === 'words') return lang.code === 'pl' ? polishWordItemSchema : wordItemSchema;
  return kind === 'grammar' ? grammarItemSchemaFor(lang) : verbItemSchemaFor(lang);
};

/** The file an AI returns: `{ "items": [...] }`, for the language being learned. */
export const importFileSchema = (kind: Kind, lang: Language = SPANISH) =>
  z.strictObject({ items: z.array(itemSchemaFor(kind, lang)).min(1).max(500) });

/** The JSON Schema text given to the AI and stored in D1 (R3). */
export const jsonSchemaFor = (kind: Kind, lang: Language = SPANISH): string =>
  JSON.stringify(
    {
      title: `lv_${lang.name.toLowerCase()} ${kind} import`,
      ...z.toJSONSchema(importFileSchema(kind, lang), { io: 'input', unrepresentable: 'any' }),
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

/** Parse pasted text: `{ "items": [...] }` or a bare array. */
export const parseImport = <K extends Kind>(
  kind: K,
  raw: string,
  lang: Language = SPANISH,
): ParseResult<ImportItems[K]> => {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, issues: [{ path: '(json)', message: (e as Error).message }] };
  }
  const r = importFileSchema(kind, lang).safeParse(Array.isArray(data) ? { items: data } : data);
  return r.success
    ? { ok: true, value: r.data.items as ImportItems[K] }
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
export const wordCreateSchema = wordItemSchema.extend({ topicId: id.nullable().optional() });
/** Edit a word: the same fields; a missing note clears it. */
export const wordUpdateSchema = wordItemSchema.extend({ topicId: id.nullable() });
export const importBodySchema = z.strictObject({
  topicId: id,
  items: z.array(z.unknown()).min(1).max(500),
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
