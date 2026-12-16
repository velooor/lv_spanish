/** Accounts (R17): Google token checks, the owner claim, per-user progress. No network. */
import type { webcrypto } from 'node:crypto';
import { seeded } from '@lvs/domain';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import { GOOGLE_CERTS, googleVerifier, type Identity } from './auth.ts';
import type { D1Like } from './db.ts';
import { sqliteD1 } from './testing/sqliteD1.ts';

type KeyPair = webcrypto.CryptoKeyPair;

const CLIENT = 'client-123.apps.googleusercontent.com';
const NOW = Date.UTC(2026, 11, 15, 12);
let keys: KeyPair;
let jwk: webcrypto.JsonWebKey;

const b64url = (data: string | Uint8Array) =>
  Buffer.from(data).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const sign = async (claims: Record<string, unknown>, kid = 'k1', key = keys.privateKey) => {
  const h = b64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const p = b64url(JSON.stringify(claims));
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${h}.${p}`),
  );
  return `${h}.${p}.${b64url(new Uint8Array(sig))}`;
};

const good = {
  iss: 'https://accounts.google.com',
  aud: CLIENT,
  sub: 'g-1',
  email: 'ana@example.test',
  email_verified: true,
  name: 'Ana',
  exp: NOW / 1000 + 600,
};

beforeAll(async () => {
  keys = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
});

const certs = () =>
  vi.fn((url: string | URL | Request) => {
    expect(url).toBe(GOOGLE_CERTS);
    return Promise.resolve(Response.json({ keys: [{ ...jwk, kid: 'k1', alg: 'RS256' }] }));
  });

describe('googleVerifier', () => {
  it('accepts a valid token and caches the keys', async () => {
    const fetcher = certs();
    const verify = googleVerifier(CLIENT, fetcher, () => NOW);
    expect(await verify(await sign(good))).toEqual({
      sub: 'g-1',
      email: 'ana@example.test',
      name: 'Ana',
    });
    await verify(await sign({ ...good, sub: 'g-2' }));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another app', { ...good, aud: 'other' }, 'another app'],
    ['expired', { ...good, exp: NOW / 1000 - 1 }, 'expired'],
    ['unverified email', { ...good, email_verified: false }, 'not verified'],
    ['wrong issuer', { ...good, iss: 'https://evil.test' }, 'issuer'],
  ])('refuses a token for %s', async (_, claims, why) => {
    const verify = googleVerifier(CLIENT, certs(), () => NOW);
    await expect(verify(await sign(claims))).rejects.toThrow(why);
  });

  it('refuses a forged signature, an unknown key and garbage', async () => {
    const other = await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    );
    const verify = googleVerifier(CLIENT, certs(), () => NOW);
    await expect(verify(await sign(good, 'k1', other.privateKey))).rejects.toThrow('bad signature');
    await expect(verify(await sign(good, 'k9'))).rejects.toThrow('unknown key');
    await expect(verify('not.a.token')).rejects.toThrow('not a token');
  });
});

describe('accounts in the app', () => {
  let DB: D1Like;
  const ana: Identity = { sub: 'g-ana', email: 'ana@example.test', name: 'Ana' };
  const ben: Identity = { sub: 'g-ben', email: 'ben@example.test', name: 'Ben' };
  // The test verifier maps a token to an identity, so app flows need no keys.
  const app = createApp({
    rng: seeded(1),
    verifier: () => (t) => {
      const who = new Map([
        ['ana', ana],
        ['ben', ben],
      ]).get(t.replace(/_+$/, ''));
      return who ? Promise.resolve(who) : Promise.reject(new Error('bad'));
    },
  });
  const env = (over: Record<string, string> = {}) => ({
    DB,
    GOOGLE_CLIENT_ID: CLIENT,
    OWNER_EMAIL: 'Ana@Example.test',
    ...over,
  });
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- typed response helper
  const req = async <T>(
    path: string,
    init: { method?: string; json?: unknown; token?: string } = {},
    e = env(),
  ) => {
    const res = await app.request(
      `/api${path}`,
      {
        method: init.method ?? (init.json === undefined ? 'GET' : 'POST'),
        headers: {
          ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
          ...(init.json === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(init.json === undefined ? {} : { body: JSON.stringify(init.json) }),
      },
      e,
    );
    return { status: res.status, body: (await res.json()) as T };
  };
  const google = async (idToken: string) =>
    (
      await req<{ token: string; user: { email: string } }>('/auth/google', {
        json: { idToken: idToken.padEnd(10, '_') },
      })
    ).body;

  beforeEach(() => {
    // Progress learned before accounts existed (migration 0002 gives it to user 1, the owner).
    DB = sqliteD1({
      before: '0002',
      sql: `INSERT INTO topics (id, title, position) VALUES (1, 'T', 0);
            INSERT INTO words (id, es, ru, topic_id) VALUES (1, 'hola', 'привет', 1);
            INSERT INTO progress VALUES ('word', 1, 'es-ru', 4, '2026-12-30', 0, 4, 0, '2026-12-14'),
                                        ('word', 1, 'ru-es', 4, '2026-12-30', 0, 4, 0, '2026-12-14');
            INSERT INTO answers (kind, item_id, direction, correct, answered_on) VALUES ('word', 1, 'es-ru', 1, '2026-12-14');`,
    });
  });

  it('asks for a session everywhere but sign-in', async () => {
    expect((await req('/topics')).status).toBe(401);
    expect((await req('/topics', { token: 'nope' })).status).toBe(401);
    expect((await req('/stats?today=2026-12-14')).status).toBe(401);
  });

  it('gives the owner email the learning done before accounts (case-insensitive)', async () => {
    const owner = await google('ana');
    expect(owner.user.email).toBe('ana@example.test');
    const stats = await req<{ total: { known: number }; accuracy: number }>(
      '/stats?today=2026-12-14',
      { token: owner.token },
    );
    expect(stats.body.total.known).toBe(1);
    expect(stats.body.accuracy).toBe(1);
    expect((await req<{ id: number }>('/me', { token: owner.token })).body.id).toBe(1);
    // Signing in again (new device) reaches the same account.
    expect((await req<{ id: number }>('/me', { token: (await google('ana')).token })).body.id).toBe(
      1,
    );
  });

  it('keeps progress apart and materials shared', async () => {
    await google('ana');
    const b = await google('ben');
    expect((await req<{ id: number }>('/me', { token: b.token })).body.id).not.toBe(1);
    const stats = await req<{ total: { known: number }; accuracy: number | null }>(
      '/stats?today=2026-12-14',
      { token: b.token },
    );
    expect(stats.body.total.known).toBe(0);
    expect(stats.body.accuracy).toBeNull();
    await req('/answers', {
      token: b.token,
      json: {
        today: '2026-12-15',
        answers: [{ kind: 'word', itemId: 1, direction: 'es-ru', correct: false }],
      },
    });
    const ownerToken = (await google('ana')).token;
    const owner = await req<{ total: { known: number } }>('/stats?today=2026-12-15', {
      token: ownerToken,
    });
    expect(owner.body.total.known).toBe(1);
    // Materials: Ben trains on the same topics; only admins change them (R19).
    expect((await req<unknown[]>('/topics', { token: b.token })).body).toHaveLength(1);
  });

  describe('admins (R19, user 2026-12-15)', () => {
    const word = { es: 'adiós', ru: 'пока', type: 'phrase' };

    it('lets only the owner and listed admins change the materials', async () => {
      const owner = (await google('ana')).token;
      const ben = (await google('ben')).token;
      expect((await req<{ admin: boolean }>('/me', { token: owner })).body.admin).toBe(true);
      expect((await req<{ admin: boolean }>('/me', { token: ben })).body.admin).toBe(false);
      // A learner keeps training (topics, sessions, answers) but cannot touch the materials.
      expect((await req('/topics', { token: ben })).status).toBe(200);
      expect(
        (await req('/session?topics=1&mode=mixed&today=2026-12-15', { token: ben })).status,
      ).toBe(200);
      for (const [path, init] of [
        ['/words', { json: word }],
        ['/words', {}],
        ['/topics', { json: { title: 'X' } }],
        ['/topics/1', { method: 'DELETE' }],
        ['/import', { json: { topicId: 1, words: [word] } }],
        ['/prompt', {}],
        ['/schema', {}],
        ['/admins', {}],
        ['/admins', { json: { email: 'ben@example.test' } }],
      ] as const)
        expect((await req(path, { ...init, token: ben })).status, path).toBe(403);

      // The owner makes Ben an admin by email (any case); then he may.
      const added = await req<{ owner: string; emails: string[] }>('/admins', {
        token: owner,
        json: { email: 'Ben@Example.test' },
      });
      expect(added.body).toEqual({ owner: 'ana@example.test', emails: ['ben@example.test'] });
      expect((await req<{ admin: boolean }>('/me', { token: ben })).body.admin).toBe(true);
      expect((await req('/words', { token: ben, json: word })).status).toBe(201);

      // Removed again: refused again.
      const left = await req<{ emails: string[] }>('/admins/ben%40example.test', {
        token: owner,
        method: 'DELETE',
      });
      expect(left.body.emails).toEqual([]);
      expect((await req('/words', { token: ben })).status).toBe(403);
    });

    it('keeps the owner an admin and lists them apart', async () => {
      const owner = (await google('ana')).token;
      // Adding the owner stores nothing; removing the owner is refused.
      const r = await req<{ emails: string[] }>('/admins', {
        token: owner,
        json: { email: 'ANA@example.test' },
      });
      expect(r.body.emails).toEqual([]);
      const del = await req('/admins/ana%40example.test', { token: owner, method: 'DELETE' });
      expect(del.status).toBe(400);
      expect((await req('/admins', { token: owner, json: { email: 'not an email' } })).status).toBe(
        400,
      );
    });

    it('has no owner admin without the secret: only listed emails', async () => {
      const ana = (await google('ana')).token;
      expect(
        (await req<{ admin: boolean }>('/me', { token: ana }, env({ OWNER_EMAIL: '' }))).body.admin,
      ).toBe(false);
    });
  });

  it('does not give the owner account to another email', async () => {
    const b = await google('ben');
    expect((await req<{ id: number }>('/me', { token: b.token })).body.id).not.toBe(1);
    const owner = await google('ana');
    expect((await req<{ id: number }>('/me', { token: owner.token })).body.id).toBe(1);
  });

  it('signs out one session only', async () => {
    const one = (await google('ana')).token;
    const two = (await google('ana')).token;
    expect((await req('/auth/logout', { token: one, json: {} })).status).toBe(200);
    expect((await req('/me', { token: one })).status).toBe(401);
    expect((await req('/me', { token: two })).status).toBe(200);
  });

  it('refuses a bad Google token, and says when sign-in is not configured', async () => {
    expect((await req('/auth/google', { json: { idToken: 'forged-token' } })).status).toBe(500);
    const noClient = env();
    delete (noClient as Partial<typeof noClient>).GOOGLE_CLIENT_ID;
    expect((await req('/auth/google', { json: { idToken: 'ana_______' } }, noClient)).status).toBe(
      503,
    );
  });

  it('has no dev sign-in unless DEV_LOGIN is 1 (production never sets it)', async () => {
    expect((await req('/auth/dev', { json: { email: 'x@example.test' } })).status).toBe(404);
    const on = await req<{ token: string }>(
      '/auth/dev',
      { json: { email: 'x@example.test' } },
      env({ DEV_LOGIN: '1' }),
    );
    expect(on.status).toBe(200);
    expect(on.body.token).toMatch(/^[\w-]{40,}$/);
  });
});
