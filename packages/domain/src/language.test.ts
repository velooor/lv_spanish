import { describe, expect, it } from 'vitest';
import { languageFor, POLISH, SPANISH } from './language.ts';
import type { Verb, Word } from './model.ts';
import { DEFAULT_PROMPT, defaultPrompt, PROMPT_EXAMPLES, promptWithSchema } from './prompts.ts';
import { seeded } from './random.ts';
import { importFileSchema, jsonSchemaFor, parseImport } from './schemas.ts';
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
    const r = parseImport(
      '{"words": [{"pl": "książka", "ru": "книга", "type": "noun", "note": "ж. р."}]}',
      POLISH,
    );
    expect(r.ok && r.value.words).toEqual([
      { es: 'książka', ru: 'книга', type: 'noun', note: 'ж. р.' },
    ]);
  });

  it('refuses a Spanish word file and Spanish verbs', () => {
    expect(
      parseImport('{"words": [{"es": "el libro", "ru": "книга", "type": "noun"}]}', POLISH).ok,
    ).toBe(false);
    const spanishVerb = JSON.stringify({
      verbs: [
        {
          infinitive: 'tener',
          ru: 'иметь',
          tense: 'presente',
          forms: { yo: 'a', tu: 'a', el: 'a', nosotros: 'a', vosotros: 'a', ellos: 'a' },
        },
      ],
    });
    expect(parseImport(spanishVerb, POLISH).ok).toBe(false);
    expect(parseImport(spanishVerb).ok).toBe(true);
  });

  it('accepts the Polish prompt example, and the prompt shows it', () => {
    const prompt = defaultPrompt(POLISH);
    expect(importFileSchema(POLISH).safeParse(PROMPT_EXAMPLES.pl).success).toBe(true);
    expect(prompt).toContain('I am learning Polish (level A1)');
    expect(prompt).toContain('"pl": "książka"');
  });

  it('gives the AI a Polish JSON Schema: "pl" words, Polish persons and tenses', () => {
    const schema = jsonSchemaFor(POLISH);
    expect(schema).toContain('"title": "lv_polish materials import"');
    expect(schema).toContain('"pl"');
    for (const s of ['"ja"', '"oni"', '"terazniejszy"', '"przeszly"', '"przyszly"'])
      expect(schema).toContain(s);
    expect(schema).not.toContain('"yo"');
    expect(promptWithSchema('P', POLISH)).toContain('lv_polish materials import');
  });

  it('keeps the Spanish prompt and schema the default', () => {
    expect(defaultPrompt(SPANISH)).toBe(DEFAULT_PROMPT);
    expect(jsonSchemaFor()).toContain('"title": "lv_spanish materials import"');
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
    expect(s.exercises).toHaveLength(1);
    const table = s.exercises[0];
    expect(table).toMatchObject({
      type: 'table',
      tense: 'Czas teraźniejszy',
      persons: ['ja', 'ty', 'on / ona / ono', 'my', 'wy', 'oni / one'],
      forms: mieć.forms,
    });
    // No regular guess in Polish, and no other tense of mieć: the tiles are its own forms.
    expect(table?.type === 'table' && [...table.tiles].sort()).toEqual([...mieć.forms].sort());
  });

  it('takes wrong tiles from the same verb in another tense', () => {
    const past: Verb = {
      ...mieć,
      id: 2,
      tense: 'przeszly',
      forms: ['miałem', 'miałeś', 'miał', 'mieliśmy', 'mieliście', 'mieli'],
    };
    const s = buildSession({
      words: [],
      grammar: [],
      verbs: [mieć, past],
      bank: [],
      progress: new Map(),
      language: POLISH,
      mode: 'verbs',
      today: TODAY,
      size: 1,
      rng: seeded(3),
    });
    const t = s.exercises[0];
    expect(t?.type === 'table' && t.tiles).toHaveLength(8);
    const decoys = t?.type === 'table' ? t.tiles.filter((x) => !t.forms.includes(x)) : [];
    const other = t?.type === 'table' && t.itemId === 1 ? past.forms : mieć.forms;
    expect(decoys).toHaveLength(2);
    for (const d of decoys) expect(other).toContain(d);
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
    expect(s.exercises[0]).toMatchObject({ type: 'table', tense: 'tryb' });
  });

  it('links a Polish word to its verb (no articles to strip)', () => {
    const word: Word = { id: 9, topicId: 1, es: 'mieć', ru: 'иметь', note: null };
    expect(relatedTo(word, [mieć], [], POLISH).verbs).toEqual([mieć]);
    const theWord: Word = { ...word, es: 'el mieć' };
    expect(relatedTo(theWord, [mieć], [], POLISH).verbs).toEqual([]);
    expect(relatedTo(theWord, [mieć], [], SPANISH).verbs).toEqual([mieć]);
  });
});
