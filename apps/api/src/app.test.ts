import { DEFAULT_PROMPTS, jsonSchemaFor, PREVIOUS_PROMPTS, seeded } from '@lvs/domain';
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

    await call('POST', '/import/words', { topicId: a.body.id, items: sixWords.slice(0, 2) });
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
        topicId: t.body.id,
      },
    );
    expect(moved.body).toMatchObject({ es: 'hola', topicId: t.body.id, note: 'informal' });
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

describe('import (R2)', () => {
  it('previews with dryRun, skips duplicates, then saves every kind', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    const items = [...sixWords.slice(0, 2), sixWords[0]];
    const dry = await call('POST', '/import/words', { topicId: t.id, items, dryRun: true });
    expect(dry.body).toEqual({
      added: 2,
      items: ['es0 — ru0', 'es1 — ru1'],
      duplicates: ['es0 — ru0'],
    });
    expect((await call<unknown[]>('GET', '/words')).body).toHaveLength(0);

    await call('POST', '/import/words', { topicId: t.id, items });
    const again = await call<{ added: number }>('POST', '/import/words', { topicId: t.id, items });
    expect(again.body.added).toBe(0);

    const g = { sentence: 'Yo ___ Ana.', answer: 'soy', wrong: ['estoy', 'es'], hint: 'Я Анна.' };
    expect(
      (await call('POST', '/import/grammar', { topicId: t.id, items: [g] })).body,
    ).toMatchObject({ added: 1 });
    const v = { infinitive: 'tener', ru: 'иметь', tense: 'presente', forms };
    expect((await call('POST', '/import/verbs', { topicId: t.id, items: [v] })).body).toMatchObject(
      { added: 1 },
    );
    expect(
      (await call<{ grammar: number; verbs: number }[]>('GET', '/topics')).body[0],
    ).toMatchObject({
      grammar: 1,
      verbs: 1,
    });
  });

  it('skips near-duplicates: other letter case or extra spaces, in the bank and in the paste', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    await call('POST', '/words', { es: 'el libro', ru: 'книга' });
    const items = [
      { es: 'El  Libro', ru: 'Книга' },
      { es: 'la mesa', ru: 'стол' },
      { es: 'La Mesa ', ru: 'СТОЛ' },
      { es: 'sí', ru: 'да' },
      { es: 'si', ru: 'да' },
    ];
    const r = await call('POST', '/import/words', { topicId: t.id, items });
    expect(r.body).toEqual({
      added: 3,
      items: ['la mesa — стол', 'sí — да', 'si — да'],
      duplicates: ['El  Libro — Книга', 'La Mesa — СТОЛ'],
    });
    const verb = { infinitive: 'tener', ru: 'иметь', tense: 'presente', forms };
    await call('POST', '/import/verbs', { topicId: t.id, items: [verb] });
    const again = await call('POST', '/import/verbs', {
      topicId: t.id,
      items: [{ ...verb, infinitive: ' Tener' }],
    });
    expect(again.body).toMatchObject({ added: 0 });
  });

  it('reports schema errors per item and unknown kinds or topics', async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    const bad = await call<{ issues: { path: string }[] }>('POST', '/import/words', {
      topicId: t.id,
      items: [{ es: 'x' }],
    });
    expect(bad.status).toBe(400);
    expect(bad.body.issues[0]?.path).toBe('items.0.ru');
    expect((await call('POST', '/import/songs', { topicId: t.id, items: [1] })).status).toBe(404);
    expect((await call('POST', '/import/words', { topicId: 42, items: sixWords })).status).toBe(
      404,
    );
  });
});

describe('prompts and schemas (R3)', () => {
  it('upgrades an untouched earlier default prompt, but keeps an edited one', async () => {
    const old = PREVIOUS_PROMPTS.words[0] ?? '';
    await DB.prepare("INSERT INTO prompts (kind, text) VALUES ('words', ?)").bind(old).run();
    await DB.prepare("INSERT INTO prompts (kind, text) VALUES ('verbs', 'Mine')").run();
    const p = (await call<{ kind: string; text: string }[]>('GET', '/prompts')).body;
    expect(p.find((x) => x.kind === 'words')?.text).toBe(DEFAULT_PROMPTS.words);
    expect(p.find((x) => x.kind === 'verbs')?.text).toBe('Mine');
  });

  it('seeds defaults, keeps edits and stores the code schema', async () => {
    const p = await call<{ kind: string; text: string }[]>('GET', '/prompts');
    expect(p.body.map((x) => x.kind)).toEqual(['grammar', 'verbs', 'words']);
    expect(p.body.find((x) => x.kind === 'words')?.text).toBe(DEFAULT_PROMPTS.words);

    const saved = await call<{ text: string }>('PUT', '/prompts/words', { text: 'My prompt' });
    expect(saved.body.text).toBe('My prompt');
    expect((await call<{ text: string }[]>('GET', '/prompts')).body[2]?.text).toBe('My prompt');
    expect((await call('PUT', '/prompts/songs', { text: 'x' })).status).toBe(404);

    await DB.prepare("INSERT INTO schemas (kind, json) VALUES ('words', 'old')").run();
    const s = await call<{ kind: string; json: string }[]>('GET', '/schemas');
    expect(s.body.find((x) => x.kind === 'words')?.json).toBe(jsonSchemaFor('words'));
    expect(s.body).toHaveLength(3);
  });
});

describe('training (R5–R8)', () => {
  const setup = async () => {
    const { body: t } = await call<{ id: number }>('POST', '/topics', { title: 'T' });
    await call('POST', '/import/words', { topicId: t.id, items: sixWords });
    await call('POST', '/import/grammar', {
      topicId: t.id,
      items: [{ sentence: 'Yo ___.', answer: 'soy', wrong: ['es', 'eres'] }],
    });
    await call('POST', '/import/verbs', {
      topicId: t.id,
      items: [{ infinitive: 'tener', ru: 'иметь', tense: 'presente', forms }],
    });
    return t.id;
  };

  it('starts with learn cards and moves answered items out until due', async () => {
    const id = await setup();
    const s = await call<{ practice: boolean; exercises: { type: string }[] }>(
      'GET',
      `/session?topics=${String(id)}&today=${TODAY}`,
    );
    expect(s.body.practice).toBe(false);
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
    expect(test.body.exercises.some((e) => e.itemId === word.id && e.direction === 'ru-es')).toBe(
      true,
    );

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
    await call('POST', '/import/words', {
      topicId: words.id,
      items: [{ es: 'tener', ru: 'иметь' }, ...sixWords.slice(0, 3)],
    });
    await call('POST', '/import/verbs', {
      topicId: verbs.id,
      items: [{ infinitive: 'tener', ru: 'иметь', tense: 'presente', forms }],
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
