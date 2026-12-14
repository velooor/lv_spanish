/** zod schemas: AI imports (R2), their JSON Schema (R3) and API bodies (docs/API.md). */
import { z } from 'zod';
import { isDay } from './dates.ts';
import { PERSONS, TENSES } from './verbs.ts';

export const KINDS = ['words', 'grammar', 'verbs'] as const;
export type Kind = (typeof KINDS)[number];
export const kindSchema = z.enum(KINDS);

const text = (max: number) => z.string().trim().min(1).max(max);

export const wordItemSchema = z.strictObject({
  es: text(200).describe('Spanish word or phrase, with the article for nouns: "el libro"'),
  ru: text(200).describe('Russian translation'),
  note: text(300).optional().describe('Optional: gender, plural, a short example'),
});

export const grammarItemSchema = z
  .strictObject({
    sentence: text(300).describe('Spanish sentence with exactly one gap written as ___'),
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

const formsShape = Object.fromEntries(PERSONS.map((p) => [p, text(60)])) as Record<
  (typeof PERSONS)[number],
  ReturnType<typeof text>
>;

export const verbItemSchema = z.strictObject({
  infinitive: text(60).describe('Spanish infinitive, e.g. "tener"'),
  ru: text(100).describe('Russian meaning, e.g. "иметь"'),
  tense: z.enum(TENSES),
  forms: z
    .strictObject(formsShape)
    .describe('The six forms: yo, tú, él/ella/usted, nosotros, vosotros, ellos/ellas/ustedes'),
});

export type WordItem = z.infer<typeof wordItemSchema>;
export type GrammarItem = z.infer<typeof grammarItemSchema>;
export type VerbItem = z.infer<typeof verbItemSchema>;
export interface ImportItems {
  words: WordItem[];
  grammar: GrammarItem[];
  verbs: VerbItem[];
}

const itemSchemas = { words: wordItemSchema, grammar: grammarItemSchema, verbs: verbItemSchema };

/** The file an AI returns: `{ "items": [...] }`. */
export const importFileSchema = <K extends Kind>(kind: K) =>
  z.strictObject({ items: z.array(itemSchemas[kind]).min(1).max(500) });

/** The JSON Schema text given to the AI and stored in D1 (R3). */
export const jsonSchemaFor = (kind: Kind): string =>
  JSON.stringify(
    {
      title: `lv_spanish ${kind} import`,
      ...z.toJSONSchema(importFileSchema(kind), { io: 'input', unrepresentable: 'any' }),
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
export const parseImport = <K extends Kind>(kind: K, raw: string): ParseResult<ImportItems[K]> => {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, issues: [{ path: '(json)', message: (e as Error).message }] };
  }
  const r = importFileSchema(kind).safeParse(Array.isArray(data) ? { items: data } : data);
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
});
