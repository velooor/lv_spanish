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
} from '@lvs/domain';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { z } from 'zod';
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
import { type D1Like, q } from './db.ts';
import { HttpError } from './errors.ts';
import { createSession, getStats, saveAnswers } from './training.ts';

export interface Env {
  DB: D1Like;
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

type App = Hono<{ Bindings: Env }>;

export const createApp = (rng: Rng = Math.random) => {
  const app: App = new Hono<{ Bindings: Env }>();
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

  contentRoutes(app);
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
      await importItems(q(c.env.DB), kind, parse(importBodySchema, await body(c.req.raw))),
    );
  });

  app.get('/prompts', async (c) => c.json(await listPrompts(q(c.env.DB))));
  app.put('/prompts/:kind', async (c) => {
    const kind = c.req.param('kind');
    if (!isKind(kind)) throw new HttpError(404, `Unknown kind ${kind}`);
    const { text } = parse(promptPutSchema, await body(c.req.raw));
    return c.json(await savePrompt(q(c.env.DB), kind, text));
  });
  app.get('/schemas', async (c) => c.json(await listSchemas(q(c.env.DB))));
};

/** Sessions, answers and stats (R5–R8). */
const trainingRoutes = (app: App, rng: Rng): void => {
  app.get('/session', async (c) =>
    c.json(await createSession(q(c.env.DB), parse(sessionQuerySchema, c.req.query()), rng)),
  );
  app.post('/answers', async (c) => {
    const { today, answers } = parse(answersBodySchema, await body(c.req.raw));
    await saveAnswers(q(c.env.DB), today, answers);
    return c.json({ ok: true });
  });
  app.get('/stats', async (c) =>
    c.json(await getStats(q(c.env.DB), parse(daySchema, c.req.query('today')))),
  );
};
