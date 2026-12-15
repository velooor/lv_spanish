/** The Hono app: routes of docs/API.md over a D1Like database. */
import {
  answersBodySchema,
  importBodySchema,
  promptPutSchema,
  type Rng,
  sessionQuerySchema,
  toIssues,
  topicCreateSchema,
  topicPatchSchema,
  wordCreateSchema,
  wordUpdateSchema,
  daySchema,
  languageFor,
  type Language,
} from '@lvs/domain';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { z } from 'zod';
import {
  createTopic,
  createWord,
  deleteTopic,
  deleteWord,
  updateWord,
  importItems,
  isKind,
  listPrompts,
  listSchemas,
  listTopics,
  listWords,
  savePrompt,
  updateTopic,
} from './content.ts';
import {
  googleVerifier,
  signIn,
  signOut,
  type User,
  userFromHeader,
  type VerifyIdToken,
} from './auth.ts';
import { addAdmin, isAdmin, listAdmins, removeAdmin, requireAdmin } from './admins.ts';
import { type D1Like, q } from './db.ts';
import { HttpError } from './errors.ts';
import { createSession, getStats, getSync, saveAnswers } from './training.ts';

export interface Env {
  DB: D1Like;
  /** The Google OAuth web client id (a Worker var; R17). */
  GOOGLE_CLIENT_ID?: string;
  /** The owner's email (a Worker secret): its first sign-in takes user 1. */
  OWNER_EMAIL?: string;
  /** "1" only in local dev and e2e (.dev.vars): enables POST /api/auth/dev. Never in production. */
  DEV_LOGIN?: string;
  /** The language this instance teaches: "es" (default) or "pl" (wrangler.jsonc vars, ADR 0003). */
  LANGUAGE?: string;
}

const langOf = (env: Env): Language => languageFor(env.LANGUAGE);

export interface AppDeps {
  rng?: Rng;
  /** Builds the Google token check for a client id (tests pass their own keys). */
  verifier?: (clientId: string) => VerifyIdToken;
}

/** The Android WebView (Capacitor) calls the production API from these origins. */
export const APP_ORIGINS = ['https://localhost', 'capacitor://localhost', 'http://localhost'];

const parse = <S extends z.ZodType>(schema: S, data: unknown): z.output<S> => {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, 'Invalid request', toIssues(r.error));
  return r.data;
};

const idParam = (s: string): number => {
  const n = Number(s);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Invalid id ${s}`);
  return n;
};

const body = async (req: Request): Promise<unknown> => {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, 'Body is not JSON');
  }
};

type App = Hono<{ Bindings: Env; Variables: { user: User } }>;

/** Routes that work without a session. */
const OPEN = new Set(['/api/auth/google', '/api/auth/dev']);
/** Materials and the admin list: admins only (R19), except the topic list every learner trains on. */
const ADMIN_ONLY = /^\/api\/(topics|words|import|prompts|schemas|admins)(\/|$)/;
const needsAdmin = (method: string, path: string) =>
  ADMIN_ONLY.test(path) && !(method === 'GET' && path === '/api/topics');

export const createApp = ({ rng = Math.random, verifier = googleVerifier }: AppDeps = {}) => {
  const app: App = new Hono<{ Bindings: Env; Variables: { user: User } }>();
  app.use('*', cors({ origin: APP_ORIGINS }));
  app.onError((err, c) => {
    if (err instanceof HttpError)
      return c.json(
        { error: err.message, ...(err.issues ? { issues: err.issues } : {}) },
        err.status,
      );
    console.error(err);
    return c.json({ error: 'Server error' }, 500);
  });

  authRoutes(app, verifier);
  // Every other route needs a signed-in user (R17): materials are shared, progress is theirs.
  app.use('*', async (c, next) => {
    if (c.req.method === 'OPTIONS' || OPEN.has(c.req.path)) return next();
    const user = await userFromHeader(q(c.env.DB), c.req.header('authorization'));
    c.set('user', user);
    if (needsAdmin(c.req.method, c.req.path))
      await requireAdmin(q(c.env.DB), user, c.env.OWNER_EMAIL);
    return next();
  });
  app.get('/me', async (c) =>
    c.json({ ...c.var.user, admin: await isAdmin(q(c.env.DB), c.var.user, c.env.OWNER_EMAIL) }),
  );
  contentRoutes(app);
  adminRoutes(app);
  trainingRoutes(app, rng);
  app.all('*', () => {
    throw new HttpError(404, 'No such endpoint');
  });
  return new Hono<{ Bindings: Env }>().route('/api', app);
};

/** Topics, words, imports, prompts and schemas (R1–R4). */
const contentRoutes = (app: App): void => {
  app.get('/topics', async (c) => c.json(await listTopics(q(c.env.DB))));
  app.post('/topics', async (c) => {
    const { title } = parse(topicCreateSchema, await body(c.req.raw));
    return c.json(await createTopic(q(c.env.DB), title), 201);
  });
  app.patch('/topics/:id', async (c) =>
    c.json(
      await updateTopic(
        q(c.env.DB),
        idParam(c.req.param('id')),
        parse(topicPatchSchema, await body(c.req.raw)),
      ),
    ),
  );
  app.delete('/topics/:id', async (c) => {
    await deleteTopic(q(c.env.DB), idParam(c.req.param('id')));
    return c.json({ ok: true });
  });

  app.get('/words', async (c) => c.json(await listWords(q(c.env.DB), c.req.query('topic'))));
  app.post('/words', async (c) =>
    c.json(await createWord(q(c.env.DB), parse(wordCreateSchema, await body(c.req.raw))), 201),
  );
  app.put('/words/:id', async (c) =>
    c.json(
      await updateWord(
        q(c.env.DB),
        idParam(c.req.param('id')),
        parse(wordUpdateSchema, await body(c.req.raw)),
      ),
    ),
  );
  app.delete('/words/:id', async (c) => {
    await deleteWord(q(c.env.DB), idParam(c.req.param('id')));
    return c.json({ ok: true });
  });

  app.post('/import/:kind', async (c) => {
    const kind = c.req.param('kind');
    if (!isKind(kind)) throw new HttpError(404, `Unknown kind ${kind}`);
    return c.json(
      await importItems(
        q(c.env.DB),
        kind,
        parse(importBodySchema, await body(c.req.raw)),
        langOf(c.env),
      ),
    );
  });

  app.get('/prompts', async (c) => c.json(await listPrompts(q(c.env.DB), langOf(c.env))));
  app.put('/prompts/:kind', async (c) => {
    const kind = c.req.param('kind');
    if (!isKind(kind)) throw new HttpError(404, `Unknown kind ${kind}`);
    const { text } = parse(promptPutSchema, await body(c.req.raw));
    return c.json(await savePrompt(q(c.env.DB), kind, text, langOf(c.env)));
  });
  app.get('/schemas', async (c) => c.json(await listSchemas(q(c.env.DB), langOf(c.env))));
};

const adminBodySchema = z.strictObject({ email: z.email() });

/** Who may change the materials (R19); the middleware already let only admins in. */
const adminRoutes = (app: App): void => {
  app.get('/admins', async (c) => c.json(await listAdmins(q(c.env.DB), c.env.OWNER_EMAIL)));
  app.post('/admins', async (c) => {
    const { email } = parse(adminBodySchema, await body(c.req.raw));
    return c.json(await addAdmin(q(c.env.DB), email, c.var.user, c.env.OWNER_EMAIL));
  });
  app.delete('/admins/:email', async (c) => {
    const email = parse(z.email(), decodeURIComponent(c.req.param('email')));
    return c.json(await removeAdmin(q(c.env.DB), email, c.env.OWNER_EMAIL));
  });
};

/** Sign-in with Google, sign-out, and the local-only dev sign-in (R17). */
const authRoutes = (app: App, verifier: (clientId: string) => VerifyIdToken): void => {
  const verifiers = new Map<string, VerifyIdToken>();
  app.post('/auth/google', async (c) => {
    const clientId = c.env.GOOGLE_CLIENT_ID;
    if (!clientId) throw new HttpError(503, 'Google sign-in is not configured');
    const { idToken } = parse(idTokenSchema, await body(c.req.raw));
    let verify = verifiers.get(clientId);
    if (!verify) verifiers.set(clientId, (verify = verifier(clientId)));
    return c.json(await signIn(q(c.env.DB), await verify(idToken), c.env.OWNER_EMAIL));
  });
  app.post('/auth/dev', async (c) => {
    if (c.env.DEV_LOGIN !== '1') throw new HttpError(404, 'No such endpoint');
    const { email } = parse(devLoginSchema, await body(c.req.raw));
    return c.json(
      await signIn(q(c.env.DB), { sub: `dev:${email}`, email, name: email }, c.env.OWNER_EMAIL),
    );
  });
  app.post('/auth/logout', async (c) => {
    await signOut(q(c.env.DB), c.req.header('authorization'));
    return c.json({ ok: true });
  });
};

const idTokenSchema = z.strictObject({ idToken: z.string().min(10).max(5000) });
const devLoginSchema = z.strictObject({ email: z.email() });

/** Sessions, answers and stats (R5–R8), for the signed-in user. */
const trainingRoutes = (app: App, rng: Rng): void => {
  app.get('/session', async (c) =>
    c.json(
      await createSession(
        q(c.env.DB),
        parse(sessionQuerySchema, c.req.query()),
        rng,
        c.var.user.id,
        langOf(c.env),
      ),
    ),
  );
  app.post('/answers', async (c) => {
    const { today, answers, id } = parse(answersBodySchema, await body(c.req.raw));
    const { duplicate } = await saveAnswers(q(c.env.DB), c.var.user.id, today, answers, id);
    return c.json(duplicate ? { ok: true, duplicate } : { ok: true });
  });
  // R20: the Android app's offline copy, only the parts whose version changed.
  app.get('/sync', async (c) => {
    const version = (name: string) => {
      const v = c.req.query(name);
      return v === undefined || v === '' ? null : parse(z.coerce.number().int().min(0), v);
    };
    return c.json(
      await getSync(q(c.env.DB), c.var.user.id, {
        materials: version('materials'),
        progress: version('progress'),
      }),
    );
  });
  app.get('/stats', async (c) =>
    c.json(await getStats(q(c.env.DB), c.var.user.id, parse(daySchema, c.req.query('today')))),
  );
};
