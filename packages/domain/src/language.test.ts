import { describe, expect, it } from 'vitest';
import { languageFor, POLISH, SPANISH } from './language.ts';
import type { Verb, Word } from './model.ts';
import {
  DEFAULT_PROMPTS,
  defaultPrompts,
  PL_PROMPT_EXAMPLES,
  previousPrompts,
  PREVIOUS_PROMPTS,
  promptWithSchema,
} from './prompts.ts';
import { seeded } from './random.ts';
import { importFileSchema, jsonSchemaFor, KINDS, parseImport } from './schemas.ts';
import { buildSession, relatedTo } from './session.ts';
import { TODAY } from './testing.ts';

// One app per language from one code base (ADR 0003; user, 2026-12-15: a Polish instance).

const mieć: Verb = {
  id: 1,
  topicId: 1,
  infinitive: 'mieć',
  ru: 'иметь',
  tense: 'terazniejszy',
  forms: ['mam', 'masz', 'ma', 'mamy', 'macie', 'mają'],
};

describe('languageFor', () => {
  it('is Spanish by default and Polish for "pl"', () => {
    expect(languageFor(undefined)).toBe(SPANISH);
    expect(languageFor('')).toBe(SPANISH);
    expect(languageFor('es')).toBe(SPANISH);
    expect(languageFor('pl')).toBe(POLISH);
  });

  it('refuses an unknown language instead of teaching the wrong one', () => {
    expect(() => languageFor('fr')).toThrow('Unknown language "fr"');
  });
});

describe('Polish imports', () => {
  it('takes words as "pl" and stores them like every word', () => {
    const r = parseImport('words', '[{"pl": "książka", "ru": "книга", "note": "ж. р."}]', POLISH);
    expect(r).toEqual({ ok: true, value: [{ es: 'książka', ru: 'книга', note: 'ж. р.' }] });
  });

  it('refuses a Spanish word file and Spanish verbs', () => {
    expect(parseImport('words', '[{"es": "el libro", "ru": "книга"}]', POLISH).ok).toBe(false);
    const spanishVerb = JSON.stringify([
      {
        infinitive: 'tener',
        ru: 'иметь',
        tense: 'presente',
        forms: { yo: 'a', tu: 'a', el: 'a', nosotros: 'a', vosotros: 'a', ellos: 'a' },
      },
    ]);
    expect(parseImport('verbs', spanishVerb, POLISH).ok).toBe(false);
    expect(parseImport('verbs', spanishVerb).ok).toBe(true);
  });

  it('accepts every Polish prompt example, and each prompt shows them', () => {
    const prompts = defaultPrompts(POLISH);
    for (const kind of KINDS) {
      expect(
        importFileSchema(kind, POLISH).safeParse({ items: PL_PROMPT_EXAMPLES[kind] }).success,
      ).toBe(true);
      expect(prompts[kind]).toContain('I am learning Polish (level A1)');
      expect(prompts[kind]).toContain(JSON.stringify(PL_PROMPT_EXAMPLES[kind][0]));
    }
  });

  it('gives the AI a Polish JSON Schema: "pl" words, Polish persons and tenses', () => {
    const words = jsonSchemaFor('words', POLISH);
    expect(words).toContain('"title": "lv_polish words import"');
    expect(words).toContain('"pl"');
    const verbs = jsonSchemaFor('verbs', POLISH);
    for (const s of ['"ja"', '"oni"', '"terazniejszy"', '"przeszly"', '"przyszly"'])
      expect(verbs).toContain(s);
    expect(verbs).not.toContain('"yo"');
    expect(promptWithSchema('P', 'verbs', POLISH)).toContain('lv_polish verbs import');
  });

  it('keeps the Spanish prompts and schemas exactly as they were', () => {
    expect(defaultPrompts(SPANISH)).toEqual(DEFAULT_PROMPTS);
    expect(previousPrompts(SPANISH)).toBe(PREVIOUS_PROMPTS);
    expect(previousPrompts(POLISH)).toEqual({ words: [], grammar: [], verbs: [] });
    expect(jsonSchemaFor('words')).toContain('"title": "lv_spanish words import"');
  });
});

describe('Polish sessions', () => {
  it('labels verb tasks with Polish persons and tenses, without a "regular" guess', () => {
    const s = buildSession({
      words: [],
      grammar: [],
      verbs: [mieć],
      bank: [],
      progress: new Map(),
      language: POLISH,
      mode: 'verbs',
      today: TODAY,
      size: 6,
      rng: seeded(3),
    });
    const tasks = s.exercises.flatMap((e) => (e.type === 'verb' ? [e] : []));
    expect(tasks.length).toBeGreaterThan(0);
    for (const t of tasks) {
      expect(t.tense).toBe('Czas teraźniejszy');
      expect(['ja', 'ty', 'on / ona / ono', 'my', 'wy', 'oni / one']).toContain(t.person);
      expect(mieć.forms).toEqual(expect.arrayContaining(t.options));
    }
  });

  it('shows an unknown stored tense as it is', () => {
    const s = buildSession({
      words: [],
      grammar: [],
      verbs: [{ ...mieć, tense: 'tryb' }],
      bank: [],
      progress: new Map(),
      language: POLISH,
      mode: 'verbs',
      today: TODAY,
      size: 1,
      rng: seeded(3),
    });
    expect(s.exercises[0]).toMatchObject({ type: 'verb', tense: 'tryb' });
  });

  it('links a Polish word to its verb (no articles to strip)', () => {
    const word: Word = { id: 9, topicId: 1, es: 'mieć', ru: 'иметь', note: null };
    expect(relatedTo(word, [mieć], [], POLISH).verbs).toEqual([mieć]);
    const theWord: Word = { ...word, es: 'el mieć' };
    expect(relatedTo(theWord, [mieć], [], POLISH).verbs).toEqual([]);
    expect(relatedTo(theWord, [mieć], [], SPANISH).verbs).toEqual([mieć]);
  });
});
