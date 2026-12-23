import { describe, expect, it } from 'vitest';
import { POLISH, SPANISH } from './language.ts';
import { DEFAULT_PROMPT, PREVIOUS_PROMPTS, PROMPT_EXAMPLES, promptWithSchema } from './prompts.ts';
import {
  answersBodySchema,
  importBodySchema,
  importFileSchema,
  itemLabel,
  jsonSchemaFor,
  parseImport,
  sessionQuerySchema,
  wordCreateSchema,
} from './schemas.ts';

const forms = {
  yo: 'tengo',
  tu: 'tienes',
  el: 'tiene',
  nosotros: 'tenemos',
  vosotros: 'tenéis',
  ellos: 'tienen',
};
const libro = { es: 'el libro', ru: 'книга', type: 'noun' };

describe('parseImport (one file: words, grammar, verbs; user 2026-12-16)', () => {
  it('takes any of the three sections, trims text, and fills the missing ones as empty', () => {
    const r = parseImport('{"words":[{"es":" el libro ","ru":"книга","type":"noun"}]}');
    expect(r).toEqual({
      ok: true,
      value: { words: [{ es: 'el libro', ru: 'книга', type: 'noun' }], grammar: [], verbs: [] },
    });
    const v = { infinitive: 'tener', ru: 'иметь', tense: 'presente', forms };
    const all = parseImport(JSON.stringify({ words: [libro], verbs: [v], grammar: [] }));
    expect(all.ok && all.value.verbs).toEqual([v]);
  });

  it('refuses a file with nothing to import, an unknown section or a bare array', () => {
    for (const raw of ['{}', '{"words":[],"verbs":[]}', '{"songs":[1]}', '[]']) {
      const r = parseImport(raw);
      expect(r.ok).toBe(false);
    }
  });

  it('names the section, item and field of each error', () => {
    const r = parseImport(
      JSON.stringify({
        words: [
          { es: 'x', type: 'noun' },
          { ...libro, extra: 1 },
        ],
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.map((i) => i.path)).toEqual(['words.0.ru', 'words.1']);
  });

  it('requires a known word type from the AI', () => {
    expect(parseImport(JSON.stringify({ words: [{ es: 'hola', ru: 'привет' }] })).ok).toBe(false);
    expect(parseImport(JSON.stringify({ words: [{ ...libro, type: 'thing' }] })).ok).toBe(false);
  });

  it('reports broken JSON', () => {
    const r = parseImport('{nope');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0]?.path).toBe('(json)');
  });

  it('checks the grammar gap and wrong options', () => {
    const ok = { sentence: 'Yo ___ estudiante.', answer: 'soy', wrong: ['estoy', 'es'] };
    const g = (x: object) => parseImport(JSON.stringify({ grammar: [x] }));
    expect(g(ok).ok).toBe(true);
    for (const bad of [
      { ...ok, sentence: 'Yo soy.' },
      { ...ok, sentence: '___ y ___' },
      { ...ok, wrong: ['soy', 'es'] },
    ])
      expect(g(bad).ok).toBe(false);
  });

  it('requires all six verb forms and a known tense', () => {
    const v = { infinitive: 'tener', ru: 'иметь', tense: 'presente', forms };
    const p = (x: object) => parseImport(JSON.stringify({ verbs: [x] }));
    expect(p(v).ok).toBe(true);
    expect(p({ ...v, tense: 'pasado' }).ok).toBe(false);
    expect(p({ ...v, forms: { yo: 'tengo' } }).ok).toBe(false);
  });
});

describe('JSON Schema and prompt', () => {
  it('exports one JSON Schema with the three sections', () => {
    const s = JSON.parse(jsonSchemaFor()) as { title: string; properties: object };
    expect(s.title).toBe('lv_spanish materials import');
    expect(Object.keys(s.properties)).toEqual(['words', 'grammar', 'verbs']);
    expect(jsonSchemaFor()).toContain('"vosotros"');
    expect(jsonSchemaFor()).toContain('"adjective"');
  });

  it('asks for the article on every noun, the word type and no repeated words', () => {
    expect(DEFAULT_PROMPT).toContain('EVERY noun MUST start with its definite article');
    expect(DEFAULT_PROMPT).toContain('each Spanish word appears once');
    expect(DEFAULT_PROMPT).toContain('"type": one of "noun", "verb"');
    expect(PREVIOUS_PROMPTS).toEqual({ es: [], pl: [] });
  });

  it('ends each language prompt with an example that passes its own import schema', () => {
    for (const lang of [SPANISH, POLISH]) {
      const example = PROMPT_EXAMPLES[lang.code];
      expect(importFileSchema(lang).safeParse(example).success).toBe(true);
      expect(DEFAULT_PROMPT).toContain('Example of the expected output');
    }
    expect(DEFAULT_PROMPT).toContain('"es": "el libro"');
  });

  it('joins the prompt with its schema', () => {
    const text = promptWithSchema(DEFAULT_PROMPT);
    expect(text.startsWith(DEFAULT_PROMPT)).toBe(true);
    expect(text).toContain(jsonSchemaFor());
  });
});

describe('labels and API bodies', () => {
  it('labels items for previews', () => {
    expect(itemLabel('words', { es: 'el libro', ru: 'книга' })).toBe('el libro — книга');
    expect(
      itemLabel('grammar', { sentence: 'Yo ___.', answer: 'soy', wrong: ['es', 'eres'] }),
    ).toBe('Yo [soy].');
    expect(itemLabel('verbs', { infinitive: 'tener', ru: 'иметь', tense: 'presente', forms })).toBe(
      'tener (presente)',
    );
  });

  it('parses a session query with defaults', () => {
    expect(sessionQuerySchema.parse({ topics: '1,2', today: '2026-12-14' })).toEqual({
      topics: [1, 2],
      mode: 'mixed',
      today: '2026-12-14',
      size: 20,
      lesson: 1,
    });
    expect(sessionQuerySchema.safeParse({ topics: '1', today: '2026-02-30' }).success).toBe(false);
  });

  it('validates answers and manual words', () => {
    const a = { kind: 'verb', itemId: 1, direction: 'p5', correct: true };
    expect(answersBodySchema.safeParse({ today: '2026-12-14', answers: [a] }).success).toBe(true);
    expect(
      answersBodySchema.safeParse({ today: '2026-12-14', answers: [{ ...a, direction: 'p6' }] })
        .success,
    ).toBe(false);
    expect(wordCreateSchema.parse({ es: 'hola', ru: 'привет', topicId: null }).topicId).toBeNull();
    expect(wordCreateSchema.parse({ es: 'hola', ru: 'привет', type: 'phrase' }).type).toBe(
      'phrase',
    );
    expect(wordCreateSchema.safeParse({ es: 'hola', ru: 'привет', type: 'x' }).success).toBe(false);
    expect(importBodySchema.safeParse({ topicId: 1, words: [1], dryRun: true }).success).toBe(true);
    expect(importBodySchema.safeParse({ topicId: 1, items: [1] }).success).toBe(false);
  });
});
