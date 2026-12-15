import { defaultPrompts, jsonSchemaFor, POLISH, seeded } from '@lvs/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import type { D1Like } from './db.ts';
import { sqliteD1 } from './testing/sqliteD1.ts';

// The Polish instance (ADR 0003; user, 2026-12-15): the same Worker with LANGUAGE=pl
// (wrangler.jsonc env.polish) teaches Polish from its own D1.

const app = createApp({ rng: seeded(3) });
let DB: D1Like;
let TOKEN = '';

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- typed response helper
const call = async <T = unknown>(method: string, path: string, json?: unknown, language = 'pl') => {
  const headers: Record<string, string> = TOKEN ? { authorization: `Bearer ${TOKEN}` } : {};
  const res = await app.request(
    `/api${path}`,
    json === undefined
      ? { method, headers }
      : {
          method,
          body: JSON.stringify(json),
          headers: { ...headers, 'content-type': 'application/json' },
        },
    { DB, DEV_LOGIN: '1', LANGUAGE: language, OWNER_EMAIL: 'pl@example.test' },
  );
  return { status: res.status, body: (await res.json()) as T };
};

const mieć = {
  infinitive: 'mieć',
  ru: 'иметь',
  tense: 'terazniejszy',
  forms: { ja: 'mam', ty: 'masz', on: 'ma', my: 'mamy', wy: 'macie', oni: 'mają' },
};

beforeEach(async () => {
  DB = sqliteD1();
  TOKEN = '';
  TOKEN = (await call<{ token: string }>('POST', '/auth/dev', { email: 'pl@example.test' })).body
    .token;
});

const topic = async () =>
  (await call<{ id: number }>('POST', '/topics', { title: 'Lekcja 1' })).body.id;

describe('a Polish Worker (LANGUAGE=pl)', () => {
  it('seeds the Polish prompts and serves the Polish schemas', async () => {
    const prompts = (await call<{ kind: string; text: string }[]>('GET', '/prompts')).body;
    const polish = defaultPrompts(POLISH);
    expect(prompts.map((p) => p.text)).toEqual([polish.grammar, polish.verbs, polish.words]);
    const schemas = (await call<{ kind: string; json: string }[]>('GET', '/schemas')).body;
    expect(schemas.find((s) => s.kind === 'verbs')?.json).toBe(jsonSchemaFor('verbs', POLISH));
  });

  it('imports Polish words and verbs, and refuses Spanish ones', async () => {
    const id = await topic();
    const words = await call('POST', '/import/words', {
      topicId: id,
      items: [
        { pl: 'mieć', ru: 'иметь' },
        { pl: 'książka', ru: 'книга' },
      ],
    });
    expect(words).toMatchObject({ status: 200, body: { added: 2 } });
    const verbs = await call('POST', '/import/verbs', { topicId: id, items: [mieć] });
    expect(verbs).toMatchObject({ status: 200, body: { added: 1 } });
    const spanish = await call('POST', '/import/words', {
      topicId: id,
      items: [{ es: 'el libro', ru: 'книга' }],
    });
    expect(spanish.status).toBe(400);
  });

  it('stores the forms in Polish person order and labels the tasks in Polish', async () => {
    const id = await topic();
    await call('POST', '/import/verbs', { topicId: id, items: [mieć] });
    const s = await call<{ exercises: { tense: string; person: string; answer: string }[] }>(
      'GET',
      `/session?topics=${String(id)}&mode=verbs&today=2026-12-15&size=6`,
    );
    const persons = ['ja', 'ty', 'on / ona / ono', 'my', 'wy', 'oni / one'];
    for (const e of s.body.exercises) {
      expect(e.tense).toBe('Czas teraźniejszy');
      expect(e.answer).toBe(Object.values(mieć.forms)[persons.indexOf(e.person)]);
    }
  });

  it('fails loudly when configured with an unknown language', async () => {
    const r = await call('GET', '/prompts', undefined, 'xx');
    expect(r.status).toBe(500);
  });
});
