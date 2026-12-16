/** R20: the Android app's offline copy and its answers sent later (user, 2026-12-15). */
import { seeded } from '@lvs/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import type { D1Like } from './db.ts';
import { sqliteD1 } from './testing/sqliteD1.ts';

let DB: D1Like;
const app = createApp({ rng: seeded(5) });
const env = () => ({ DB, DEV_LOGIN: '1', OWNER_EMAIL: 'admin@example.test' });

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- typed response helper
const call = async <T = unknown>(method: string, path: string, token: string, json?: unknown) => {
  const res = await app.request(
    `/api${path}`,
    {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(json === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(json === undefined ? {} : { body: JSON.stringify(json) }),
    },
    env(),
  );
  return { status: res.status, body: (await res.json()) as T };
};
const signIn = async (email: string) =>
  (
    (await (
      await app.request(
        '/api/auth/dev',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email }),
        },
        env(),
      )
    ).json()) as { token: string }
  ).token;

interface Sync {
  materialsVersion: number;
  progressVersion: number;
  materials?: { topics: unknown[]; words: { id: number }[]; grammar: unknown[]; verbs: unknown[] };
  progress?: { key: string; box: number; dueOn: string }[];
  all: { answers: number; correct: number };
  answersByDay: Record<string, { answers: number; correct: number }>;
}
interface Stats {
  today: { answers: number; correct: number };
  accuracy: number | null;
  total: { learning: number; due: number; new: number };
}

let admin = '';
let topicId = 0;
const words = [
  { es: 'hola', ru: 'привет', type: 'phrase' },
  { es: 'adiós', ru: 'пока', type: 'phrase' },
];

beforeEach(async () => {
  DB = sqliteD1();
  admin = await signIn('admin@example.test');
  topicId = (await call<{ id: number }>('POST', '/topics', admin, { title: 'T' })).body.id;
  await call('POST', '/import', admin, { topicId, words });
});

const sync = (token: string, have = '') => call<Sync>('GET', `/sync${have}`, token);

describe('GET /api/sync (R20)', () => {
  it('sends everything the first time, then only what changed', async () => {
    const first = await sync(admin);
    expect(first.body.materials?.words).toHaveLength(2);
    expect(first.body.materials?.topics).toHaveLength(1);
    expect(first.body.progress).toEqual([]);
    const v = `?materials=${String(first.body.materialsVersion)}&progress=${String(first.body.progressVersion)}`;
    const same = await sync(admin, v);
    expect(same.body.materials).toBeUndefined();
    expect(same.body.progress).toBeUndefined();

    // Any change to the materials gives a new version: an import, an edit, a delete, a topic.
    const changes: [string, string, unknown?][] = [
      ['POST', '/words', { es: 'casa', ru: 'дом', topicId }],
      [
        'PUT',
        `/words/${String(first.body.materials?.words[0]?.id)}`,
        { ...words[0], note: 'x', topicId },
      ],
      ['DELETE', `/words/${String(first.body.materials?.words[1]?.id)}`],
      ['PATCH', `/topics/${String(topicId)}`, { title: 'T2' }],
    ];
    let version = first.body.materialsVersion;
    for (const [method, path, json] of changes) {
      expect((await call(method, path, admin, json)).status).toBeLessThan(300);
      const next = await sync(admin, `?materials=${String(version)}`);
      expect(next.body.materialsVersion, path).toBeGreaterThan(version);
      expect(next.body.materials, path).toBeDefined();
      version = next.body.materialsVersion;
    }
  });

  it('sends progress again only when the learner answered', async () => {
    const learner = await signIn('ana@example.test');
    const first = await sync(learner);
    const id = first.body.materials?.words[0]?.id ?? 0;
    await call('POST', '/answers', learner, {
      today: '2026-12-15',
      answers: [{ kind: 'word', itemId: id, direction: 'es-ru', correct: true }],
    });
    const next = await sync(learner, `?progress=${String(first.body.progressVersion)}`);
    expect(next.body.progressVersion).toBe(first.body.progressVersion + 1);
    expect(next.body.progress?.map((p) => p.key)).toEqual([`word:${String(id)}:es-ru`]);
    expect(next.body.answersByDay).toEqual({ '2026-12-15': { answers: 1, correct: 1 } });
    // Another learner's answers do not change Ana's version.
    await call('POST', '/answers', admin, {
      today: '2026-12-15',
      answers: [{ kind: 'word', itemId: id, direction: 'ru-es', correct: false }],
    });
    expect(
      (await sync(learner, `?progress=${String(next.body.progressVersion)}`)).body.progress,
    ).toBeUndefined();
  });

  it('refuses a bad version', async () => {
    expect((await sync(admin, '?materials=abc')).status).toBe(400);
  });
});

describe('answers sent after studying offline (R20)', () => {
  it('counts a resent batch once', async () => {
    const learner = await signIn('ana@example.test');
    const id = (await sync(learner)).body.materials?.words[0]?.id ?? 0;
    const batch = {
      id: 'batch-0001',
      today: '2026-12-15',
      answers: [{ kind: 'word', itemId: id, direction: 'es-ru', correct: true }],
    };
    expect((await call('POST', '/answers', learner, batch)).body).toEqual({ ok: true });
    expect((await call('POST', '/answers', learner, batch)).body).toEqual({
      ok: true,
      duplicate: true,
    });
    const stats = await call<Stats>('GET', '/stats?today=2026-12-15', learner);
    expect(stats.body.today).toEqual({ answers: 1, correct: 1 });
    expect((await call('POST', '/answers', learner, { ...batch, id: 'bad id!' })).status).toBe(400);
  });

  it('gives the same stats as answering online, on the day the answers were given', async () => {
    // Ana answers online on the 14th; Ben answers the same offline and syncs on the 15th, the
    // batches carrying their own day. The server must count them alike (user, 2026-12-15).
    const ana = await signIn('ana@example.test');
    const ben = await signIn('ben@example.test');
    const [a, b] = (await sync(ana)).body.materials?.words ?? [];
    const day1 = [
      { kind: 'word', itemId: a?.id, direction: 'es-ru', correct: true },
      { kind: 'word', itemId: b?.id, direction: 'es-ru', correct: false },
    ];
    const day1Later = [{ kind: 'word', itemId: a?.id, direction: 'ru-es', correct: true }];
    await call('POST', '/answers', ana, { today: '2026-12-14', answers: day1 });
    await call('POST', '/answers', ana, { today: '2026-12-14', answers: day1Later });
    // Ben's outbox, sent a day later in order; the first batch twice (a lost reply).
    for (const batch of [
      { id: 'ben-batch-1', today: '2026-12-14', answers: day1 },
      { id: 'ben-batch-1', today: '2026-12-14', answers: day1 },
      { id: 'ben-batch-2', today: '2026-12-14', answers: day1Later },
    ])
      await call('POST', '/answers', ben, batch);
    for (const day of ['2026-12-14', '2026-12-15']) {
      const [sa, sb] = [
        await call<Stats>('GET', `/stats?today=${day}`, ana),
        await call<Stats>('GET', `/stats?today=${day}`, ben),
      ];
      expect(sb.body, day).toEqual(sa.body);
    }
    const s14 = await call<Stats>('GET', '/stats?today=2026-12-14', ben);
    expect(s14.body.today).toEqual({ answers: 3, correct: 2 });
    const [pa, pb] = [(await sync(ana)).body.progress, (await sync(ben)).body.progress];
    expect(pb).toEqual(pa);
  });
});
