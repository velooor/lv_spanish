/** R20: studying offline in the Android app and syncing back (user, 2026-12-15). */
import { type Answer, SPANISH, type Verb } from '@lvs/domain';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type Api, ApiError, type SyncData } from '../api.ts';
import { fakeApi, fakePlatform } from '../testing/fakes.tsx';
import {
  createOffline,
  FIRST_SYNC,
  NO_NETWORK,
  type Offline,
  OfflineContext,
  timeoutFetch,
} from './offline.ts';
import { DeviceCopy, OfflineBadge, pendingText } from './OfflineViews.tsx';
import { type Batch, compact, loadOutbox, newBatchId, OUTBOX_KEY } from './store.ts';

const topic = { id: 1, title: 'Saludos', position: 0, words: 6, grammar: 0, verbs: 0 };
const words = Array.from({ length: 6 }, (_, i) => ({
  id: i + 1,
  es: `es${String(i)}`,
  ru: `ru${String(i)}`,
  note: null,
  topicId: 1,
}));

/** A server in memory: it can be out of reach, or apply a batch and lose the reply. */
const fakeServer = () => {
  const s = {
    down: false,
    loseNextReply: false,
    userId: 1,
    materialsVersion: 3,
    verbs: [] as Verb[],
    received: [] as { id?: string; today: string; answers: Answer[] }[],
    seen: new Set<string>(),
  };
  const reach = () => {
    if (s.down) throw new ApiError(NO_NETWORK, 0);
  };
  const api: Api = fakeApi({
    me: vi.fn(() => {
      reach();
      return Promise.resolve({ id: s.userId, email: 'a@example.test', name: 'A' });
    }),
    answer: vi.fn((today: string, answers: Answer[], id?: string) => {
      reach();
      if (!id || !s.seen.has(id)) s.received.push({ ...(id ? { id } : {}), today, answers });
      if (id) s.seen.add(id);
      if (s.loseNextReply) {
        s.loseNextReply = false;
        throw new ApiError(NO_NETWORK, 0);
      }
      return Promise.resolve();
    }),
    sync: vi.fn((have: { materials: number | null; progress: number | null }) => {
      reach();
      const count = s.received.reduce((n, b) => n + b.answers.length, 0);
      const d: SyncData = {
        materialsVersion: s.materialsVersion,
        progressVersion: count,
        ...(have.materials === s.materialsVersion
          ? {}
          : { materials: { topics: [topic], words, grammar: [], verbs: s.verbs } }),
        // The server's progress is not modelled: the device replays what it has not confirmed.
        ...(have.progress === count ? {} : { progress: [] }),
        all: { answers: count, correct: count },
        answersByDay: s.received.reduce<Record<string, { answers: number; correct: number }>>(
          (by, b) => {
            const t = by[b.today] ?? { answers: 0, correct: 0 };
            by[b.today] = {
              answers: t.answers + b.answers.length,
              correct: t.correct + b.answers.filter((x) => x.correct).length,
            };
            return by;
          },
          {},
        ),
      };
      return Promise.resolve(d);
    }),
  });
  return { s, api };
};

const setup = (store = fakePlatform().store, sendAfterMs = 5000) => {
  const { s, api } = fakeServer();
  const offline = createOffline({
    http: api,
    store,
    language: SPANISH,
    rng: () => 0.42,
    now: () => new Date('2026-12-15T10:00:00Z'),
    sendAfterMs,
  });
  return { s, http: api, offline, store, api: offline.api };
};

const one = (itemId: number, correct = true): Answer[] => [
  { kind: 'word', itemId, direction: 'es-ru', correct },
];

describe('the copy on the device', () => {
  it('asks to connect once when there is no copy yet', async () => {
    const { s, api } = setup();
    s.down = true;
    await expect(api.topics()).rejects.toThrow(FIRST_SYNC);
  });

  it('downloads once, then studies with the server out of reach', async () => {
    const { s, api, offline } = setup();
    expect(await api.topics()).toEqual([topic]);
    s.down = true;
    const session = await api.session([1], 'test', '2026-12-15');
    expect(session.exercises.length).toBeGreaterThan(0);
    await api.answer('2026-12-15', one(1));
    await api.answer('2026-12-15', one(2, false));
    await offline.sync();
    expect(offline.status()).toMatchObject({ online: false, pending: 2 });
    // Progress counts the unsent answers at once.
    const stats = await api.stats('2026-12-15');
    expect(stats.today).toEqual({ answers: 2, correct: 1 });
    expect(stats.total.learning).toBe(2);
    expect(stats.accuracy).toBe(0.5);
  });

  it('asks a verb table offline and keeps the answer of each person (user, 2026-12-16)', async () => {
    const { s, api, offline } = setup();
    s.verbs = [
      {
        id: 9,
        topicId: 1,
        infinitive: 'tener',
        ru: 'иметь',
        tense: 'presente',
        forms: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
      },
    ];
    await offline.sync();
    s.down = true;
    const session = await api.session([1], 'verbs', '2026-12-15');
    expect(session.exercises).toEqual([expect.objectContaining({ type: 'table', itemId: 9 })]);
    await api.answer(
      '2026-12-15',
      [0, 1, 2, 3, 4, 5].map((p) => ({
        kind: 'verb' as const,
        itemId: 9,
        direction: `p${String(p)}`,
        correct: p !== 3,
      })),
    );
    expect((await api.stats('2026-12-15')).today).toEqual({ answers: 6, correct: 5 });
    // Nothing is new any more, so the lesson is a repeat of the verb, from the answers on the phone.
    const again = await api.session([1], 'verbs', '2026-12-15');
    expect(again.lesson).toBe('repeat');
    expect(again.exercises).toEqual([expect.objectContaining({ type: 'table', itemId: 9 })]);
  });

  it('asks only for what changed', async () => {
    const { s, http, offline } = setup();
    await offline.sync();
    await offline.sync();
    expect(http.sync).toHaveBeenLastCalledWith({ materials: 3, progress: 0 });
    s.materialsVersion = 4;
    await offline.sync();
    await expect(vi.mocked(http.sync).mock.results.at(-1)?.value).resolves.toHaveProperty(
      'materials',
    );
  });
});

describe('the account offline', () => {
  it('is the last one known, and forgotten at sign-out', async () => {
    const { s, api, offline } = setup();
    await offline.sync();
    expect((await api.me()).email).toBe('a@example.test');
    s.down = true;
    expect((await api.me()).email).toBe('a@example.test');
    s.down = false;
    await api.signOut();
    s.down = true;
    await expect(api.me()).rejects.toThrow(NO_NETWORK);
  });
});

describe('no answer is lost (user, 2026-12-15)', () => {
  it('sends every answer once, oldest first, with the day it was given', async () => {
    const store = fakePlatform().store;
    const a = setup(store);
    await a.offline.sync();
    a.s.down = true;
    await a.api.answer('2026-12-14', one(1));
    await a.api.answer('2026-12-14', one(2, false));
    // The app is closed and opened again the next day, still offline: the outbox is still there.
    const b = setup(store);
    b.s.down = true;
    await b.api.answer('2026-12-15', one(3));
    await b.offline.sync();
    // The two answers of the 14th were joined into one batch (never sent yet); the 15th stays apart.
    expect(loadOutbox(store).map((b) => b.answers.length)).toEqual([2, 1]);
    // Back online; the first reply is lost on the way, so that batch is sent again.
    b.s.down = false;
    b.s.loseNextReply = true;
    await b.offline.sync();
    expect(loadOutbox(store)).toHaveLength(2);
    await b.offline.sync();
    expect(loadOutbox(store)).toHaveLength(0);
    expect(b.s.received.map((r) => [r.today, r.answers.map((x) => x.itemId)])).toEqual([
      ['2026-12-14', [1, 2]],
      ['2026-12-15', [3]],
    ]);
    expect(new Set(b.s.received.map((r) => r.id)).size).toBe(2);
    expect(b.offline.status()).toMatchObject({ online: true, pending: 0 });
  });

  it("keeps one account's answers from another account", async () => {
    const { s, api, offline, store } = setup();
    await offline.sync();
    s.down = true;
    await api.answer('2026-12-15', one(1));
    // Signed out (the batch cannot be sent offline): the answers stay, the copy goes.
    await expect(api.signOut()).resolves.toBeUndefined();
    expect(loadOutbox(store)).toHaveLength(1);
    // Someone else signs in: their sync does not send user 1's answers.
    s.down = false;
    s.userId = 2;
    await api.signInDev('b@example.test');
    await offline.sync();
    expect(s.received).toEqual([]);
    expect(loadOutbox(store)).toHaveLength(1);
    expect(offline.status().pending).toBe(0);
    // User 1 signs in again: sent.
    s.userId = 1;
    await api.signInGoogle('token-of-user-1');
    await offline.sync();
    expect(s.received).toHaveLength(1);
    expect(store.get(OUTBOX_KEY)).toBe('[]');
  });

  it('syncs after a change to the materials so the screen shows it', async () => {
    const { http, api } = setup();
    await api.createTopic('Nueva');
    await api.importItems(1, { words: [] }, true);
    await api.importItems(1, { words: [] }, false);
    expect(http.sync).toHaveBeenCalledTimes(2);
  });
});

describe('few requests (user, 2026-12-15)', () => {
  it('sends a run of answers once, after a pause in answering', async () => {
    vi.useFakeTimers();
    const { http, api, offline } = setup();
    await offline.sync();
    vi.mocked(http.sync).mockClear();
    for (const n of [1, 2, 3]) {
      await api.answer('2026-12-15', one(n));
      await vi.advanceTimersByTimeAsync(2000);
    }
    expect(http.answer).not.toHaveBeenCalled();
    expect(offline.status().pending).toBe(3);
    await vi.advanceTimersByTimeAsync(5000);
    // One request for the three answers.
    expect(http.answer).toHaveBeenCalledTimes(1);
    expect(vi.mocked(http.answer).mock.calls[0]?.[1]).toHaveLength(3);
    expect(http.sync).toHaveBeenCalledTimes(1);
    expect(offline.status().pending).toBe(0);
    vi.useRealTimers();
  });

  it('takes confirmed answers into the copy, so the progress is not downloaded again', async () => {
    const { s, http, api, offline } = setup();
    await offline.sync();
    await api.answer('2026-12-15', one(1));
    await api.answer('2026-12-15', one(2, false));
    await offline.sync();
    // The phone expected the server's answer count: no progress in the reply.
    const reply: unknown = await vi.mocked(http.sync).mock.results.at(-1)?.value;
    expect(reply).not.toHaveProperty('progress');
    expect(http.sync).toHaveBeenLastCalledWith({ materials: 3, progress: 2 });
    const stats = await api.stats('2026-12-15');
    expect(stats.total.learning).toBe(2);
    expect(stats.today).toEqual({ answers: 2, correct: 1 });
    // Studied on another device: the counts differ, so the progress comes again.
    s.received.push({ today: '2026-12-15', answers: one(3) });
    await offline.sync();
    expect(await vi.mocked(http.sync).mock.results.at(-1)?.value).toHaveProperty('progress');
    // Who is signed in was asked once, not on every sync.
    expect(http.me).toHaveBeenCalledTimes(1);
  });
});

describe('compact', () => {
  const batch = (id: string, n: number, over: Partial<Batch> = {}): Batch => ({
    id,
    userId: 1,
    today: '2026-12-15',
    answers: Array.from({ length: n }, (_, i) => one(i + 1)[0]!),
    ...over,
  });
  let n = 0;
  const id = () => `joined-${String(++n)}`;

  it('joins batches never sent of the same account and day', () => {
    const out = compact([batch('a', 2), batch('b', 3), batch('c', 1, { today: '2026-12-16' })], id);
    expect(out.map((b) => [b.today, b.answers.length])).toEqual([
      ['2026-12-15', 5],
      ['2026-12-16', 1],
    ]);
  });

  it('never joins a batch already tried (its id may be on the server), another account or past the limit', () => {
    const tried = batch('t', 1, { tried: true });
    expect(compact([tried, batch('b', 1)], id).map((b) => b.id)).toEqual(['t', 'b']);
    expect(compact([batch('a', 1), batch('u', 1, { userId: 2 })], id)).toHaveLength(2);
    expect(compact([batch('a', 60), batch('b', 60)], id)).toHaveLength(2);
  });
});

describe('batch ids', () => {
  it('never repeat, even in the same millisecond with the same random number', () => {
    const ids = Array.from({ length: 50 }, () => newBatchId(() => 0.5));
    expect(new Set(ids).size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[\w-]{8,64}$/);
    vi.stubGlobal('crypto', {});
    expect(newBatchId(() => 0.5)).toMatch(/^[\w-]{8,64}$/);
    vi.unstubAllGlobals();
  });
});

describe('timeoutFetch', () => {
  it('turns a failed or slow request into "no network"', async () => {
    const failing = timeoutFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(failing('/x')).rejects.toMatchObject({ status: 0, message: NO_NETWORK });
    vi.useFakeTimers();
    const slow = timeoutFetch(
      (_u, init) =>
        new Promise((_r, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
      100,
    )('/x');
    vi.advanceTimersByTime(150);
    await expect(slow).rejects.toMatchObject({ status: 0 });
    vi.useRealTimers();
    const ok = await timeoutFetch(() => Promise.resolve(new Response('{}')))('/x');
    expect(ok.status).toBe(200);
  });
});

describe('what the app shows', () => {
  it('counts in Russian', () => {
    expect(pendingText(1)).toBe('1 ответ ждёт отправки');
    expect(pendingText(3)).toBe('3 ответа ждут отправки');
    expect(pendingText(11)).toBe('11 ответов ждут отправки');
    expect(pendingText(25)).toBe('25 ответов ждут отправки');
  });

  it('shows «Офлайн», the unsent answers and a sync button', async () => {
    const { s, api, offline } = setup();
    await offline.sync();
    s.down = true;
    await api.answer('2026-12-15', one(1));
    await offline.sync();
    const ui = (o: Offline | null) =>
      render(
        <OfflineContext value={o}>
          <OfflineBadge />
          <DeviceCopy />
        </OfflineContext>,
      );
    ui(offline);
    expect(screen.getByText('Офлайн')).toBeInTheDocument();
    expect(screen.getAllByText('1 ответ ждёт отправки')).toHaveLength(2);
    expect(screen.getByText(/Обновлено:/)).toBeInTheDocument();
    s.down = false;
    fireEvent.click(screen.getByRole('button', { name: 'Обновить сейчас' }));
    await waitFor(() => {
      expect(screen.getByText('Все ответы отправлены')).toBeInTheDocument();
    });
    expect(screen.queryByText('Офлайн')).not.toBeInTheDocument();
  });

  it('shows nothing of it on the web', () => {
    const { container } = render(
      <OfflineContext value={null}>
        <OfflineBadge />
        <DeviceCopy />
      </OfflineContext>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
