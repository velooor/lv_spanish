/**
 * Accounts (R17; docs/ARCHITECTURE.md § Accounts): Google ID tokens are checked here, then the app
 * uses its own long-lived session token. Only the token's SHA-256 is stored.
 */
// Type only: the Worker's WebCrypto has the same shape (no runtime import).
import type { webcrypto } from 'node:crypto';
import type { Q } from './db.ts';
import { HttpError } from './errors.ts';

export interface Identity {
  sub: string;
  email: string;
  name: string | null;
}
export interface User {
  id: number;
  email: string | null;
  name: string | null;
}
/** Checks a Google ID token and returns who it belongs to; throws 401 when it is not valid. */
export type VerifyIdToken = (idToken: string) => Promise<Identity>;

const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
export const GOOGLE_CERTS = 'https://www.googleapis.com/oauth2/v3/certs';

const unauthorized = (why: string) => new HttpError(401, `Sign-in failed: ${why}`);

const b64urlBytes = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const b64urlJson = (s: string): unknown => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

interface Jwk extends webcrypto.JsonWebKey {
  kid?: string;
}

/**
 * A verifier for one OAuth client id. Google's public keys are fetched once per Worker isolate and
 * again when a token names a key not seen yet (Google rotates them). `fetcher` and `now` are
 * injected so tests use their own keys and clock.
 */
export const googleVerifier = (
  clientId: string,
  fetcher: typeof fetch = fetch,
  now: () => number = Date.now,
): VerifyIdToken => {
  let keys: Jwk[] = [];
  const keyFor = async (kid: string): Promise<Jwk | undefined> => {
    if (!keys.some((k) => k.kid === kid)) {
      const res = await fetcher(GOOGLE_CERTS);
      if (!res.ok) throw new HttpError(503, 'Google keys are unavailable');
      keys = ((await res.json()) as { keys: Jwk[] }).keys;
    }
    return keys.find((k) => k.kid === kid);
  };
  return async (idToken) => {
    const [h = '', p = '', sig = ''] = idToken.split('.');
    let header: { alg?: string; kid?: string };
    let claims: Record<string, unknown>;
    try {
      header = b64urlJson(h) as typeof header;
      claims = b64urlJson(p) as typeof claims;
    } catch {
      throw unauthorized('not a token');
    }
    if (header.alg !== 'RS256' || !header.kid) throw unauthorized('unexpected algorithm');
    const jwk = await keyFor(header.kid);
    if (!jwk) throw unauthorized('unknown key');
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      b64urlBytes(sig),
      new TextEncoder().encode(`${h}.${p}`),
    );
    if (!ok) throw unauthorized('bad signature');
    if (!ISSUERS.has(String(claims.iss))) throw unauthorized('wrong issuer');
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!aud.includes(clientId)) throw unauthorized('token is for another app');
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now())
      throw unauthorized('token expired');
    if (claims.email_verified !== true || typeof claims.email !== 'string')
      throw unauthorized('email not verified');
    if (typeof claims.sub !== 'string') throw unauthorized('no subject');
    return {
      sub: claims.sub,
      email: claims.email,
      name: typeof claims.name === 'string' ? claims.name : null,
    };
  };
};

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const hashToken = async (token: string): Promise<string> =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
const newToken = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Finds or creates the user for a verified identity and opens a session. The owner (user 1, who
 * holds everything learned before accounts existed) is claimed by the first sign-in with
 * `ownerEmail`, which comes from a Worker secret, not from the code.
 */
export const signIn = async (
  db: Q,
  who: Identity,
  ownerEmail: string | undefined,
): Promise<{ token: string; user: User }> => {
  let user = await db.first<User>(
    'SELECT id, email, name FROM users WHERE google_sub = ?',
    who.sub,
  );
  if (!user) {
    const owner = await db.first<{ id: number }>(
      'SELECT id FROM users WHERE id = 1 AND google_sub IS NULL',
    );
    const byEmail = await db.first<{ id: number }>(
      'SELECT id FROM users WHERE email = ? COLLATE NOCASE',
      who.email,
    );
    const id =
      owner && ownerEmail && sameEmail(who.email, ownerEmail)
        ? owner.id
        : (byEmail?.id ??
          (await db.run('INSERT INTO users (email) VALUES (?)', who.email)).last_row_id);
    await db.run(
      'UPDATE users SET google_sub = ?, email = ?, name = ? WHERE id = ?',
      who.sub,
      who.email,
      who.name,
      id,
    );
    user = { id, email: who.email, name: who.name };
  }
  const token = newToken();
  await db.run(
    'INSERT INTO auth_sessions (token_hash, user_id) VALUES (?, ?)',
    await hashToken(token),
    user.id,
  );
  return { token, user };
};

/** The signed-in user of a request's `Authorization: Bearer <token>`, or a 401. */
export const userFromHeader = async (db: Q, header: string | undefined): Promise<User> => {
  const token = /^Bearer (\S+)$/.exec(header ?? '')?.[1];
  if (!token) throw new HttpError(401, 'Sign in first');
  const hash = await hashToken(token);
  const user = await db.first<User & { lastSeen: string }>(
    `SELECT u.id, u.email, u.name, s.last_seen AS lastSeen FROM auth_sessions s
     JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
    hash,
  );
  if (!user) throw new HttpError(401, 'Sign in first');
  // Sessions never expire (sign-in only after install, user 2026-12-15); last_seen at most daily.
  if (user.lastSeen.slice(0, 10) < new Date().toISOString().slice(0, 10))
    await db.run("UPDATE auth_sessions SET last_seen = datetime('now') WHERE token_hash = ?", hash);
  return { id: user.id, email: user.email, name: user.name };
};

export const signOut = async (db: Q, header: string | undefined): Promise<void> => {
  const token = /^Bearer (\S+)$/.exec(header ?? '')?.[1];
  if (token) await db.run('DELETE FROM auth_sessions WHERE token_hash = ?', await hashToken(token));
};
