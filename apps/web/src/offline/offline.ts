/**
 * Offline study in the Android app (R20, user 2026-12-15; docs/ARCHITECTURE.md § Offline).
 * Train and Progress always work from the copy on the device; the network is used only to sync:
 * first the unsent answers, oldest first (each removed only once the server confirmed it), then
 * the parts of the data whose version changed. Everything else (Materials, admins, sign-in) still
 * goes to the server.
 */
import {
  buildSession,
  type Language,
  materialFor,
  type Rng,
  statItemsOf,
  statsReport,
} from '@lvs/domain';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { type Account, type Api, ApiError } from '../api.ts';
import type { Platform } from '../platform.ts';
import {
  type Batch,
  loadOutbox,
  loadSnapshot,
  newBatchId,
  progressView,
  saveOutbox,
  saveSnapshot,
  SNAPSHOT_KEY,
  type Snapshot,
  tallyView,
} from './store.ts';

/** The message of a request that could not reach the server (status 0). */
export const NO_NETWORK = 'Нет соединения с интернетом';
export const FIRST_SYNC =
  'Нет соединения. Подключитесь к интернету один раз, чтобы скачать материалы на телефон.';
const ME_KEY = 'lvs.offline.me';
/** The server's default session size (docs/API.md). */
const SESSION_SIZE = 20;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** A fetch that gives up after `ms` and turns any network failure into `ApiError(NO_NETWORK, 0)`. */
export const timeoutFetch =
  (fetcher: Fetch, ms = 8000): Fetch =>
  async (url, init) => {
    const abort = new AbortController();
    const timer = setTimeout(() => {
      abort.abort();
    }, ms);
    try {
      return await fetcher(url, { ...init, signal: abort.signal });
    } catch {
      throw new ApiError(NO_NETWORK, 0);
    } finally {
      clearTimeout(timer);
    }
  };

export interface OfflineStatus {
  /** False after a request could not reach the server, until one does again. */
  online: boolean;
  /** Answers on this device the server has not confirmed yet. */
  pending: number;
  syncedAt: string | null;
  syncing: boolean;
}

export interface Offline {
  api: Api;
  /** Sends the outbox and refreshes the copy; one at a time, never throws. */
  sync: () => Promise<void>;
  status: () => OfflineStatus;
  subscribe: (listener: () => void) => () => void;
  /** Syncs now, when the connection comes back and when the app returns to the foreground. */
  start: () => () => void;
}

const isNetwork = (e: unknown) => e instanceof ApiError && e.status === 0;

type Store = Platform['store'];

/**
 * One sync: the account's unsent answers oldest first, each leaving the outbox only once the
 * server confirmed it (a resend counts once: the batch id); then only the parts of the data whose
 * version changed. Another account's copy is downloaded afresh. Throws when the server is out of reach.
 */
export const syncOnce = async (http: Api, store: Store, now: () => Date, onSent: () => void) => {
  const me = await http.me();
  for (const b of loadOutbox(store).filter((x) => x.userId === me.id)) {
    await http.answer(b.today, b.answers, b.id);
    saveOutbox(
      store,
      loadOutbox(store).filter((x) => x.id !== b.id),
    );
    onSent();
  }
  const old = loadSnapshot(store);
  const mine = old?.userId === me.id ? old : null;
  const d = await http.sync({
    materials: mine?.materialsVersion ?? null,
    progress: mine?.progressVersion ?? null,
  });
  const materials = d.materials ?? mine;
  if (!materials) throw new Error('The server sent no materials');
  saveSnapshot(store, {
    userId: me.id,
    materialsVersion: d.materialsVersion,
    progressVersion: d.progressVersion,
    syncedAt: now().toISOString(),
    topics: materials.topics,
    words: materials.words,
    grammar: materials.grammar,
    verbs: materials.verbs,
    progress: d.progress ?? mine?.progress ?? [],
    all: d.all,
    answersByDay: d.answersByDay,
  });
};

/** Runs `once` one at a time; a call during a run asks for one more run after it. */
const serial = (once: () => Promise<void>) => {
  const state: { running: Promise<void> | null; again: boolean } = { running: null, again: false };
  // `again` is set by calls made while `once` runs (TypeScript cannot see that, hence a function).
  const more = () => state.again;
  const loop = async () => {
    do {
      state.again = false;
      await once();
    } while (more());
  };
  return (): Promise<void> => {
    if (state.running) {
      state.again = true;
      return state.running;
    }
    state.running = loop().finally(() => {
      state.running = null;
    });
    return state.running;
  };
};

/** Changes to the materials, each followed by a sync, so the screen's reload shows them. */
const materialsThenSync = (http: Api, sync: () => Promise<void>): Partial<Api> => {
  const thenSync =
    <A extends unknown[], R>(f: (...a: A) => Promise<R>) =>
    async (...a: A): Promise<R> => {
      const r = await f(...a);
      await sync();
      return r;
    };
  return {
    createTopic: thenSync(http.createTopic),
    updateTopic: thenSync(http.updateTopic),
    deleteTopic: thenSync(http.deleteTopic),
    createWord: thenSync(http.createWord),
    updateWord: thenSync(http.updateWord),
    deleteWord: thenSync(http.deleteWord),
    importItems: async (kind, topicId, items, dryRun) => {
      const r = await http.importItems(kind, topicId, items, dryRun);
      if (!dryRun) await sync();
      return r;
    },
  };
};

/**
 * Another account's copy goes at sign-in; unsent answers stay on the device for the same account's
 * next sign-in and are never sent under another one (R20).
 */
const accountKeepsAnswers = (
  http: Api,
  store: Store,
  sync: () => Promise<void>,
  emit: () => void,
): Partial<Api> => {
  const signedIn = <T extends { user: { id: number } }>(r: T): T => {
    store.set(ME_KEY, '');
    if (loadSnapshot(store)?.userId !== r.user.id) store.set(SNAPSHOT_KEY, '');
    emit();
    return r;
  };
  return {
    // The last known account, so Settings and the admin's tabs stay right offline.
    me: async () => {
      try {
        const me = await http.me();
        store.set(ME_KEY, JSON.stringify(me));
        return me;
      } catch (e) {
        const known = store.get(ME_KEY);
        if (isNetwork(e) && known) return JSON.parse(known) as Account;
        throw e;
      }
    },
    signInGoogle: async (idToken) => signedIn(await http.signInGoogle(idToken)),
    signInDev: async (email) => signedIn(await http.signInDev(email)),
    signOut: async () => {
      await sync();
      await http.signOut();
      store.set(SNAPSHOT_KEY, '');
      store.set(ME_KEY, '');
      emit();
    },
  };
};

/** Train and Progress from the copy; changes to the materials sync at once (R20). */
const localApi = (
  http: Api,
  store: Store,
  deps: {
    language: Language;
    rng: Rng;
    sync: () => Promise<void>;
    emit: () => void;
    online: () => boolean;
  },
): Api => {
  const { language, rng, sync, emit } = deps;
  /** The copy, downloading it first when there is none yet. */
  const copy = async (): Promise<Snapshot> => {
    if (!loadSnapshot(store)) await sync();
    const s = loadSnapshot(store);
    if (!s) throw new ApiError(deps.online() ? 'Не удалось скачать материалы' : FIRST_SYNC, 0);
    return s;
  };
  return {
    ...http,
    topics: async () => (await copy()).topics,
    session: async (topics, mode, today) => {
      const s = await copy();
      return buildSession({
        ...materialFor(s, topics, mode),
        progress: progressView(s, loadOutbox(store)),
        language,
        mode,
        today,
        size: SESSION_SIZE,
        rng,
      });
    },
    answer: async (today, answers) => {
      const s = await copy();
      // Saved before the next exercise shows, so closing the app loses nothing (R20).
      const batch: Batch = { id: newBatchId(rng), userId: s.userId, today, answers };
      saveOutbox(store, [...loadOutbox(store), batch]);
      emit();
      void sync();
    },
    stats: async (today) => {
      const s = await copy();
      const outbox = loadOutbox(store);
      return statsReport({
        topics: s.topics,
        items: statItemsOf(s),
        progress: progressView(s, outbox),
        today,
        ...tallyView(s, outbox, today),
      });
    },
    ...materialsThenSync(http, sync),
    ...accountKeepsAnswers(http, store, sync, emit),
  };
};

/** Syncs now, when the connection comes back and when the app returns to the foreground. */
const listen = (sync: () => void, lost: () => void) => {
  const visible = () => {
    if (document.visibilityState === 'visible') sync();
  };
  window.addEventListener('online', sync);
  window.addEventListener('offline', lost);
  document.addEventListener('visibilitychange', visible);
  sync();
  return () => {
    window.removeEventListener('online', sync);
    window.removeEventListener('offline', lost);
    document.removeEventListener('visibilitychange', visible);
  };
};

const statusOf = (store: Store, state: { online: boolean; syncing: boolean }): OfflineStatus => {
  const snap = loadSnapshot(store);
  const pending = loadOutbox(store)
    .filter((b) => !snap || b.userId === snap.userId)
    .reduce((n, b) => n + b.answers.length, 0);
  return { ...state, pending, syncedAt: snap?.syncedAt ?? null };
};

export const createOffline = (deps: {
  http: Api;
  store: Store;
  language: Language;
  rng?: Rng;
  now?: () => Date;
  online?: () => boolean;
}): Offline => {
  const { http, store } = deps;
  const listeners = new Set<() => void>();
  const state = { online: deps.online?.() ?? true, syncing: false };
  let status: OfflineStatus = { ...state, pending: 0, syncedAt: null };
  const emit = () => {
    status = statusOf(store, state);
    for (const l of listeners) l();
  };
  const sync = serial(async () => {
    state.syncing = true;
    emit();
    try {
      await syncOnce(http, store, deps.now ?? (() => new Date()), emit);
      state.online = true;
    } catch (e) {
      // Kept for the next sync: nothing is dropped on a failure (R20).
      if (isNetwork(e)) state.online = false;
    } finally {
      state.syncing = false;
      emit();
    }
  });
  const api = localApi(http, store, {
    language: deps.language,
    rng: deps.rng ?? Math.random,
    sync,
    emit,
    online: () => state.online,
  });
  return {
    api,
    sync,
    status: () => status,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l) && undefined;
    },
    start: () =>
      listen(
        () => {
          void sync();
        },
        () => {
          state.online = false;
          emit();
        },
      ),
  };
};

export const OfflineContext = createContext<Offline | null>(null);

const NONE = () => () => undefined;

/** The device copy's state in the Android app; null on the web (R20). */
export const useOffline = (): { offline: Offline; status: OfflineStatus } | null => {
  const offline = useContext(OfflineContext);
  const status = useSyncExternalStore(
    offline ? offline.subscribe : NONE,
    () => offline?.status() ?? null,
  );
  return offline && status ? { offline, status } : null;
};
