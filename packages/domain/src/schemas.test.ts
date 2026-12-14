import { describe, expect, it } from 'vitest';
import { DEFAULT_PROMPTS, PREVIOUS_PROMPTS, PROMPT_EXAMPLES, promptWithSchema } from './prompts.ts';
import {
  answersBodySchema,
  importFileSchema,
  itemLabel,
  jsonSchemaFor,
  KINDS,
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

describe('parseImport', () => {
  it('accepts an items object or a bare array, and trims text', () => {
    const r = parseImport('words', '{"items":[{"es":" el libro ","ru":"книга"}]}');
    expect(r).toEqual({ ok: true, value: [{ es: 'el libro', ru: 'книга' }] });
    expect(parseImport('words', '[{"es":"la mesa","ru":"стол","note":"f"}]').ok).toBe(true);
  });

  it('names the item and field of each error', () => {
    const r = parseImport('words', '{"items":[{"es":"x"}, {"es":"y","ru":"z","extra":1}]}');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.map((i) => i.path)).toEqual(['items.0.ru', 'items.1']);
    }
  });

  it('reports broken JSON', () => {
    const r = parseImport('words', '{nope');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0]?.path).toBe('(json)');
  });

  it('checks the grammar gap and wrong options', () => {
    const ok = { sentence: 'Yo ___ estudiante.', answer: 'soy', wrong: ['estoy', 'es'] };
    expect(parseImport('grammar', JSON.stringify([ok])).ok).toBe(true);
    const noGap = parseImport('grammar', JSON.stringify([{ ...ok, sentence: 'Yo soy.' }]));
    const twoGaps = parseImport('grammar', JSON.stringify([{ ...ok, sentence: '___ y ___' }]));
    const same = parseImport('grammar', JSON.stringify([{ ...ok, wrong: ['soy', 'es'] }]));
    for (const r of [noGap, twoGaps, same]) expect(r.ok).toBe(false);
  });

  it('requires all six verb forms and a known tense', () => {
    const v = { infinitive: 'tener', ru: 'иметь', tense: 'presente', forms };
    expect(parseImport('verbs', JSON.stringify([v])).ok).toBe(true);
    expect(parseImport('verbs', JSON.stringify([{ ...v, tense: 'pasado' }])).ok).toBe(false);
    expect(parseImport('verbs', JSON.stringify([{ ...v, forms: { yo: 'tengo' } }])).ok).toBe(false);
  });
});

describe('JSON Schema and prompts', () => {
  it('exports a JSON Schema for every kind', () => {
    for (const kind of KINDS) {
      const s = JSON.parse(jsonSchemaFor(kind)) as {
        title: string;
        properties: { items: unknown };
      };
      expect(s.title).toContain(kind);
      expect(s.properties.items).toBeDefined();
    }
    expect(jsonSchemaFor('verbs')).toContain('"vosotros"');
  });

  it('asks for the article on every noun and no repeated words (user, 2026-12-14)', () => {
    expect(DEFAULT_PROMPTS.words).toContain('EVERY noun MUST start with its definite article');
    expect(DEFAULT_PROMPTS.words).toContain('each Spanish word appears once');
    expect(PREVIOUS_PROMPTS.words).not.toContain(DEFAULT_PROMPTS.words);
  });

  it('gives every prompt examples that pass its own import schema', () => {
    for (const kind of KINDS) {
      expect(importFileSchema(kind).safeParse({ items: PROMPT_EXAMPLES[kind] }).success).toBe(true);
      expect(DEFAULT_PROMPTS[kind]).toContain('Example of the expected output');
      expect(DEFAULT_PROMPTS[kind]).toContain(JSON.stringify(PROMPT_EXAMPLES[kind][0]));
      expect(PREVIOUS_PROMPTS[kind]).not.toContain(DEFAULT_PROMPTS[kind]);
      expect(PREVIOUS_PROMPTS[kind].length).toBeGreaterThan(0);
    }
    // Every example noun carries its article (the words prompt's own rule).
    expect(PROMPT_EXAMPLES.words[0]?.es).toBe('el libro');
  });

  it('joins a prompt with its schema', () => {
    const text = promptWithSchema(DEFAULT_PROMPTS.grammar, 'grammar');
    expect(text.startsWith(DEFAULT_PROMPTS.grammar)).toBe(true);
    expect(text).toContain(jsonSchemaFor('grammar'));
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
  });
});
