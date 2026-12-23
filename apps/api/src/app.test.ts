import { DEFAULT_PROMPT, jsonSchemaFor, seeded } from '@lvs/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import type { D1Like } from './db.ts';
import { sqliteD1 } from './testing/sqliteD1.ts';

const TODAY = '2026-12-14';
let DB: D1Like;
/** The signed-in test user's session token (every route but sign-in needs one, R17). */
let TOKEN = '';
const app = createApp({ rng: seeded(3) });

/** A request as the signed-in test user (or as `token`; '' sends none). */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- typed response helper
const call = async <T = unknown>(method: string, path: string, json?: unknown, token = TOKEN) => {
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
  const res = await app.request(
    `/api${path}`,
    json === undefined
      ? { method, headers }
      : {
          method,
          body: JSON.stringify(json),
          headers: { ...headers, 'content-type': 'application/json' },
        },
    { DB, DEV_LOGIN: '1', OWNER_EMAIL: 'learner@example.test' },
  );
  return { status: res.status, body: (await res.json()) as T };
};

/** Signs in a dev user (local-only route) and returns their token. */
const devSignIn = async (email: string) =>
  (await call<{ token: string }>('POST', '/auth/dev', { email }, '')).body.token;

const forms = {
  yo: 'tengo',
  tu: 'tienes',
  el: 'tiene',
  nosotros: 'tenemos',
  vosotros: 'tenéis',
  ellos: 'tienen',
};
const sixWords = Array.from({ length: 6 }, (_, i) => ({
  es: `es${String(i)}`,
  ru: `ru${String(i)}`,
  type: 'noun',
}));

beforeEach(async () => {
  DB = sqliteD1();
  TOKEN = await devSignIn('learner@example.test');
});

describe('topics (R1)', () => {
  it('creates in order, renames, reorders and deletes keeping the words', async () => {
    const a = await call<{ id: number; position: number }>('POST', '/topics', { title: 'Saludos' });
    const b = await call<{ id: number; position: number }>('POST', '/topics', {
      title: 'La familia',
    });
    expect(a.status).toBe(201);
    expect([a.body.position, b.body.position]).toEqual([0, 1]);

    await call('PATCH', `/topics/${String(b.body.id)}`, { title: 'Familia', position: 0 });
    const list = await call<{ title: string; words: number }[]>('GET', '/topics');
    expect(list.body.map((t) => t.title)).toEqual(['Familia', 'Saludos']);

    await call('POST', '/import', { topicId: a.body.id, words: sixWords.slice(0, 2) });
    expect((await call<{ words: number }[]>('GET', '/topics')).body[1]?.words).toBe(2);
    expect((await call('DELETE', `/topics/${String(a.body.id)}`)).body).toEqual({ ok: true });
    expect((await call<unknown[]>('GET', '/words?topic=none')).body).toHaveLength(2);
    expect((await call('DELETE', `/topics/${String(a.body.id)}`)).status).toBe(404);
  });

  it('rejects bad input with the field named', async () => {
    const r = await call<{ issues: { path: string }[] }>('POST', '/topics', { title: '' });
    expect(r.status).toBe(400);
    expect(r.body.issues[0]?.path).toBe('title');
    expect((await call('PATCH', '/topics/abc', { title: 'x' })).status).toBe(400);
    const notJson = await app.request(
      '/api/topics',
      { method: 'POST', body: '{', headers: { authorization: `Bearer ${TOKEN}` } },
      { DB, OWNER_EMAIL: 'learner@example.test' },
    );
    expect(notJson.status).toBe(400);
    expect((await call('GET', '/nope')).status).toBe(404);
  });
});

describe('words (R4)', () => {
  it('adds a word to the bank or a topic and refuses duplicates', async () => {
    const t = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    const w = await call<{ id: number; topicId: number | null }>('POST', '/words', {
      es: 'hola',
      ru: 'привет',
    });
    expect(w.status).toBe(201);
    expect(w.body.topicId).toBeNull();
    await call('POST', '/words', { es: 'adiós', ru: 'пока', note: 'farewell', topicId: t.body.id });
    expect((await call('POST', '/words', { es: 'hola', ru: 'привет' })).status).toBe(409);
    // Letter case and extra spaces don't make a new word.
    expect((await call('POST', '/words', { es: ' Hola', ru: 'ПРИВЕТ' })).status).toBe(409);
    expect((await call('POST', '/words', { es: 'x', ru: 'y', topicId: 99 })).status).toBe(404);
    expect((await call<unknown[]>('GET', '/words')).body).toHaveLength(2);
    expect((await call<unknown[]>('GET', `/words?topic=${String(t.body.id)}`)).body).toHaveLength(
      1,
    );
    const moved = await call<{ es: string; topicId: number; note: string | null }>(
      'PUT',
      `/words/${String(w.body.id)}`,
      {
        es: 'hola',
        ru: 'здравствуй',
        note: 'informal',
        type: 'phrase',
        topicId: t.body.id,
      },
    );
    expect(moved.body).toMatchObject({
      es: 'hola',
      topicId: t.body.id,
      note: 'informal',
      type: 'phrase',
    });
    // A hand-added word may name its type (user, 2026-12-16); an unknown type is refused.
    const typed = await call<{ type: string }>('POST', '/words', {
      es: 'comer',
      ru: 'есть',
      type: 'verb',
    });
    expect(typed.body.type).toBe('verb');
    expect((await call('POST', '/words', { es: 'x', ru: 'y', type: 'thing' })).status).toBe(400);
    await call('DELETE', `/words/${String((typed.body as unknown as { id: number }).id)}`);
    expect(
      (await call('PUT', `/words/${String(w.body.id)}`, { es: 'adiós', ru: 'пока', topicId: null }))
        .status,
    ).toBe(409);
    expect(
      (await call('PUT', `/words/${String(w.body.id)}`, { es: 'Adiós', ru: 'Пока', topicId: null }))
        .status,
    ).toBe(409);
    expect((await call('PUT', '/words/999', { es: 'x', ru: 'y', topicId: null })).status).toBe(404);
    expect(
      (await call('PUT', `/words/${String(w.body.id)}`, { es: 'x', ru: 'y', topicId: 99 })).status,
    ).toBe(404);
    await call('DELETE', `/words/${String(w.body.id)}`);
    expect((await call<unknown[]>('GET', '/words')).body).toHaveLength(1);
  });
});

describe('import (R2: one file with words, grammar and verbs; user 2026-12-16)', () => {
  const g = { sentence: 'Yo ___ Ana.', answer: 'soy', wrong: ['estoy', 'es'], hint: 'Я Анна.' };
  const v = { infinitive: 'tener', ru: 'иметь', tense: 'presente', forms };

  it('previews with dryRun, skips duplicates, then saves all three sections at once', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    const file = { words: [...sixWords.slice(0, 2), sixWords[0]], grammar: [g], verbs: [v] };
    const dry = await call('POST', '/import', { topicId: t.id, ...file, dryRun: true });
    expect(dry.body).toEqual({
      added: { words: 2, grammar: 1, verbs: 1 },
      items: ['es0 — ru0', 'es1 — ru1', 'Yo [soy] Ana.', 'tener (presente)'],
      duplicates: ['es0 — ru0'],
    });
    expect((await call<unknown[]>('GET', '/words')).body).toHaveLength(0);

    await call('POST', '/import', { topicId: t.id, ...file });
    expect((await call<unknown[]>('GET', '/topics')).body[0]).toMatchObject({
      words: 2,
      grammar: 1,
      verbs: 1,
    });
    const again = await call('POST', '/import', { topicId: t.id, ...file });
    expect(again.body).toMatchObject({ added: { words: 0, grammar: 0, verbs: 0 } });
  });

  it('stores the word type from the AI', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    await call('POST', '/import', {
      topicId: t.id,
      words: [{ es: 'hablar', ru: 'говорить', type: 'verb' }],
    });
    expect((await call<{ type: string }[]>('GET', '/words')).body[0]?.type).toBe('verb');
  });

  it('skips near-duplicate grammar items and verb tenses, in the bank and in the paste', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    await call('POST', '/import', { topicId: t.id, grammar: [g], verbs: [v] });
    const r = await call('POST', '/import', {
      topicId: t.id,
      grammar: [
        { ...g, sentence: 'yo  ___ ana.', answer: 'Soy' },
        { ...g, sentence: 'Tú ___ Ana.', answer: 'eres' },
        { ...g, sentence: 'TÚ ___ ANA.', answer: 'Eres' },
      ],
      verbs: [
        { ...v, infinitive: 'TENER ' },
        { ...v, tense: 'indefinido' },
      ],
    });
    expect(r.body).toMatchObject({
      added: { grammar: 1, verbs: 1 },
      duplicates: ['yo  [Soy] ana.', 'TÚ [Eres] ANA.', 'TENER (presente)'],
    });
  });

  it('skips near-duplicates: other letter case or extra spaces, in the bank and in the paste', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    await call('POST', '/words', { es: 'el libro', ru: 'книга' });
    const words = [
      { es: 'El  Libro', ru: 'Книга' },
      { es: 'la mesa', ru: 'стол' },
      { es: 'La Mesa ', ru: 'СТОЛ' },
      { es: 'sí', ru: 'да' },
      { es: 'si', ru: 'да' },
    ].map((w) => ({ ...w, type: 'noun' }));
    const r = await call('POST', '/import', { topicId: t.id, words });
    expect(r.body).toEqual({
      added: { words: 3, grammar: 0, verbs: 0 },
      items: ['la mesa — стол', 'sí — да', 'si — да'],
      duplicates: ['El  Libro — Книга', 'La Mesa — СТОЛ'],
    });
    await call('POST', '/import', { topicId: t.id, verbs: [v] });
    const again = await call('POST', '/import', {
      topicId: t.id,
      verbs: [{ ...v, infinitive: ' Tener' }],
    });
    expect(again.body).toMatchObject({ added: { verbs: 0 } });
  });

  it('reports schema errors per section and item, an empty file and unknown topics', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    const bad = await call<{ issues: { path: string }[] }>('POST', '/import', {
      topicId: t.id,
      words: [{ es: 'x', type: 'noun' }],
    });
    expect(bad.status).toBe(400);
    expect(bad.body.issues[0]?.path).toBe('words.0.ru');
    expect((await call('POST', '/import', { topicId: t.id })).status).toBe(400);
    expect((await call('POST', '/import', { topicId: t.id, songs: [1] })).status).toBe(400);
    expect((await call('POST', '/import/words', { topicId: t.id, items: [1] })).status).toBe(404);
    expect((await call('POST', '/import', { topicId: 42, words: sixWords })).status).toBe(404);
  });
});

describe('prompt and schema (R3: one of each, user 2026-12-16)', () => {
  it('seeds the default prompt, keeps an edit, and stores the code schema', async () => {
    const p = await call<{ text: string }>('GET', '/prompt');
    expect(p.body.text).toBe(DEFAULT_PROMPT);
    const saved = await call<{ text: string }>('PUT', '/prompt', { text: 'My prompt' });
    expect(saved.body.text).toBe('My prompt');
    expect((await call<{ text: string }>('GET', '/prompt')).body.text).toBe('My prompt');
    expect((await call('PUT', '/prompt', { text: '' })).status).toBe(400);

    await DB.prepare("INSERT OR REPLACE INTO schemas (kind, json) VALUES ('all', 'old')").run();
    expect((await call('GET', '/schema')).body).toEqual({ json: jsonSchemaFor() });
    const stored = await DB.prepare('SELECT kind, json FROM schemas').all();
    expect(stored.results).toEqual([{ kind: 'all', json: jsonSchemaFor() }]);
    for (const old of ['/prompts', '/schemas']) expect((await call('GET', old)).status).toBe(404);
  });
});

describe('training (R5–R8)', () => {
  const setup = async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    await call('POST', '/import', { topicId: t.id, words: sixWords });
    await call('POST', '/import', {
      topicId: t.id,
      grammar: [{ sentence: 'Yo ___.', answer: 'soy', wrong: ['es', 'eres'] }],
    });
    await call('POST', '/import', {
      topicId: t.id,
      verbs: [{ infinitive: 'tener', ru: 'иметь', tense: 'presente', forms }],
    });
    return t.id;
  };

  it('starts with learn cards and moves answered items out until due', async () => {
    const id = await setup();
    const s = await call<{ lesson: string; practice: boolean; exercises: { type: string }[] }>(
      'GET',
      `/session?topics=${String(id)}&today=${TODAY}`,
    );
    expect(s.body.practice).toBe(false);
    expect(s.body.lesson).toBe('new');
    expect(s.body.exercises[0]?.type).toBe('learn');

    const word = (await call<{ id: number }[]>('GET', '/words')).body[0]!;
    await call('POST', '/answers', {
      today: TODAY,
      answers: [{ kind: 'word', itemId: word.id, direction: 'es-ru', correct: true }],
    });
    const test = await call<{ exercises: { itemId: number; direction: string }[] }>(
      'GET',
      `/session?topics=${String(id)}&today=${TODAY}&mode=test`,
    );
    expect(test.body.exercises.some((e) => e.itemId === word.id && e.direction === 'es-ru')).toBe(
      false,
    );
    // A word that was answered is no new material: both directions wait for the repeat lesson.
    expect(test.body.exercises.some((e) => e.itemId === word.id)).toBe(false);
    const repeat = await call<{ lesson: string; exercises: { itemId: number }[] }>(
      'GET',
      `/session?topics=${String(id)}&today=${TODAY}&mode=test&lesson=6`,
    );
    expect(repeat.body.lesson).toBe('repeat');
    expect(repeat.body.exercises.every((e) => e.itemId === word.id)).toBe(true);

    for (const mode of ['grammar', 'verbs', 'match', 'learn']) {
      const r = await call<{ exercises: unknown[] }>(
        'GET',
        `/session?topics=${String(id)}&today=${TODAY}&mode=${mode}`,
      );
      expect(r.body.exercises.length).toBeGreaterThan(0);
    }
    expect((await call('GET', `/session?topics=x&today=${TODAY}`)).status).toBe(400);
  });

  it("brings a word's verb from another topic into Mixed (user, 2026-12-15)", async () => {
    const { body: words } = await call<{ id: number }>('POST', '/topics', { title: 'Words' });
    const { body: verbs } = await call<{ id: number }>('POST', '/topics', { title: 'Verbs' });
    await call('POST', '/import', {
      topicId: words.id,
      words: [{ es: 'tener', ru: 'иметь', type: 'verb' }, ...sixWords.slice(0, 3)],
    });
    await call('POST', '/import', {
      topicId: verbs.id,
      verbs: [{ infinitive: 'tener', ru: 'иметь', tense: 'presente', forms }],
    });
    const s = await call<{ exercises: { type: string }[] }>(
      'GET',
      `/session?topics=${String(words.id)}&today=${TODAY}`,
    );
    expect(s.body.exercises.some((e) => e.type === 'verb')).toBe(true);
    const test = await call<{ exercises: { type: string }[] }>(
      'GET',
      `/session?topics=${String(words.id)}&today=${TODAY}&mode=test`,
    );
    expect(test.body.exercises.some((e) => e.type === 'verb')).toBe(false);
  });

  it('keeps a wrong answer in today and counts stats', async () => {
    const id = await setup();
    const word = (await call<{ id: number }[]>('GET', '/words')).body[0]!;
    await call('POST', '/answers', {
      today: TODAY,
      answers: [
        { kind: 'word', itemId: word.id, direction: 'es-ru', correct: false },
        { kind: 'grammar', itemId: 1, direction: 'gap', correct: true },
      ],
    });
    const stats = await call<{
      topics: { id: number | null; learning: number; due: number; total: number }[];
      today: { answers: number; correct: number };
      accuracy: number;
    }>('GET', `/stats?today=${TODAY}`);
    expect(stats.body.topics[0]).toMatchObject({ id, total: 8, learning: 2, due: 1 });
    expect(stats.body.today).toEqual({ answers: 2, correct: 1 });
    expect(stats.body.accuracy).toBe(0.5);
    expect((await call('GET', '/stats')).status).toBe(400);
  });

  it('lists items without a topic in stats', async () => {
    await call('POST', '/words', { es: 'hola', ru: 'привет' });
    const stats = await call<{ topics: { id: number | null; title: string }[]; accuracy: null }>(
      'GET',
      `/stats?today=${TODAY}`,
    );
    expect(stats.body.topics).toEqual([
      expect.objectContaining({ id: null, title: 'Без темы', new: 1 }),
    ]);
    expect(stats.body.accuracy).toBeNull();
  });
});

describe('errors', () => {
  it('hides unexpected errors behind a 500', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken: D1Like = {
      prepare: () => {
        throw new Error('boom');
      },
      batch: () => Promise.resolve([]),
    };
    const res = await app.request(
      '/api/topics',
      { headers: { authorization: `Bearer ${TOKEN}` } },
      { DB: broken },
    );
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Server error' });
    spy.mockRestore();
  });
});
