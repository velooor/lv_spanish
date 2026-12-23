/** The client for docs/API.md. Screens get it from context, so tests pass a fake. */
import type {
  Answer,
  Counts,
  Grammar,
  Issue,
  Kind,
  Mode,
  WordType,
  ReviewState,
  Session,
  Tally,
  Verb,
  Word,
} from '@lvs/domain';
import { createContext, useContext } from 'react';
import type { Auth } from './auth.ts';

export interface Topic {
  id: number;
  title: string;
  position: number;
  words: number;
  grammar: number;
  verbs: number;
}
export interface WordRow {
  id: number;
  es: string;
  ru: string;
  note: string | null;
  topicId: number | null;
  type?: WordType | null;
}
/** A word as typed by hand (R4); `type` is optional there. */
export interface WordInput {
  es: string;
  ru: string;
  note?: string;
  type?: WordType;
  topicId: number | null;
}
export interface ImportResult {
  added: Record<Kind, number>;
  items: string[];
  duplicates: string[];
}
/** One import file's sections, as pasted (the server checks them again). */
export type ImportFile = Partial<Record<Kind, unknown[]>>;
export interface Prompt {
  text: string;
  updatedAt: string;
}
export interface Stats {
  topics: ({ id: number | null; title: string } & Counts)[];
  total: Counts;
  today: { answers: number; correct: number };
  accuracy: number | null;
}

export interface Api {
  topics: () => Promise<Topic[]>;
  createTopic: (title: string) => Promise<Topic>;
  updateTopic: (id: number, patch: { title?: string; position?: number }) => Promise<Topic>;
  deleteTopic: (id: number) => Promise<void>;
  createWord: (w: WordInput) => Promise<WordRow>;
  /** `topic`: a topic id, or 'none' for words without a topic. */
  words: (topic: number | 'none') => Promise<WordRow[]>;
  updateWord: (id: number, w: WordInput) => Promise<WordRow>;
  deleteWord: (id: number) => Promise<void>;
  /** One file with words, grammar and verbs (R2, user 2026-12-16). */
  importItems: (topicId: number, file: ImportFile, dryRun: boolean) => Promise<ImportResult>;
  prompt: () => Promise<Prompt>;
  savePrompt: (text: string) => Promise<Prompt>;
  schema: () => Promise<{ json: string }>;
  session: (topics: number[], mode: Mode, today: string, lesson?: number) => Promise<Session>;
  /** `id` (the Android app's batch id, R20) makes a resent batch count once. */
  answer: (today: string, answers: Answer[], id?: string) => Promise<void>;
  /** R20: the offline copy, only the parts whose version differs from `have`. */
  sync: (have: { materials: number | null; progress: number | null }) => Promise<SyncData>;
  stats: (today: string) => Promise<Stats>;
  /** R17: exchanges a Google ID token for the app's own session. */
  signInGoogle: (idToken: string) => Promise<SignedIn>;
  /** Local development only (the server refuses it in production). */
  signInDev: (email: string) => Promise<SignedIn>;
  me: () => Promise<Account>;
  signOut: () => Promise<void>;
  /** R19: who may change the materials (admins only). */
  admins: () => Promise<Admins>;
  addAdmin: (email: string) => Promise<Admins>;
  removeAdmin: (email: string) => Promise<Admins>;
}

export interface ProgressEntry extends ReviewState {
  key: string;
}
export interface SyncData {
  materialsVersion: number;
  progressVersion: number;
  materials?: { topics: Topic[]; words: Word[]; grammar: Grammar[]; verbs: Verb[] };
  progress?: ProgressEntry[];
  all: Tally;
  answersByDay: Record<string, Tally>;
}

export interface Admins {
  /** The owner (always an admin, cannot be removed); null when the server has none set. */
  owner: string | null;
  emails: string[];
}

export interface Account {
  id: number;
  email: string | null;
  name: string | null;
  /** R19: may change the materials. Only `me` says it; sign-in answers leave it out. */
  admin?: boolean;
}
export interface SignedIn {
  token: string;
  user: Account;
}

/** An API error with the server's message and per-field issues. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issues: Issue[] = [],
  ) {
    super(message);
  }
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * `auth` adds the session token to every request; a 401 means the session is gone, so the device
 * signs out and the app shows the sign-in screen (R17).
 */
export const httpApi = (base: string, fetcher: Fetch = (u, i) => fetch(u, i), auth?: Auth): Api => {
  const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const token = auth?.token();
    const res = await fetcher(`${base}/api${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; issues?: Issue[] };
    if (res.status === 401 && token) auth?.set(null);
    if (!res.ok)
      throw new ApiError(data.error ?? `HTTP ${String(res.status)}`, res.status, data.issues);
    return data as T;
  };
  return {
    topics: () => call('GET', '/topics'),
    createTopic: (title) => call('POST', '/topics', { title }),
    updateTopic: (id, patch) => call('PATCH', `/topics/${String(id)}`, patch),
    deleteTopic: async (id) => {
      await call('DELETE', `/topics/${String(id)}`);
    },
    createWord: (w) => call('POST', '/words', w),
    words: (topic) => call('GET', `/words?topic=${String(topic)}`),
    updateWord: (id, w) => call('PUT', `/words/${String(id)}`, w),
    deleteWord: async (id) => {
      await call('DELETE', `/words/${String(id)}`);
    },
    importItems: (topicId, file, dryRun) => call('POST', '/import', { topicId, ...file, dryRun }),
    prompt: () => call('GET', '/prompt'),
    savePrompt: (text) => call('PUT', '/prompt', { text }),
    schema: () => call('GET', '/schema'),
    session: (topics, mode, today, lesson = 1) =>
      call(
        'GET',
        `/session?topics=${topics.join(',')}&mode=${mode}&today=${today}&lesson=${String(lesson)}`,
      ),
    answer: async (today, answers, id) => {
      await call('POST', '/answers', id ? { today, answers, id } : { today, answers });
    },
    sync: (have) =>
      call(
        'GET',
        `/sync?materials=${have.materials === null ? '' : String(have.materials)}&progress=${have.progress === null ? '' : String(have.progress)}`,
      ),
    stats: (today) => call('GET', `/stats?today=${today}`),
    signInGoogle: (idToken) => call('POST', '/auth/google', { idToken }),
    signInDev: (email) => call('POST', '/auth/dev', { email }),
    me: () => call('GET', '/me'),
    signOut: async () => {
      await call('POST', '/auth/logout', {});
    },
    admins: () => call('GET', '/admins'),
    addAdmin: (email) => call('POST', '/admins', { email }),
    removeAdmin: (email) => call('DELETE', `/admins/${encodeURIComponent(email)}`),
  };
};

export const ApiContext = createContext<Api | null>(null);

export const useApi = (): Api => {
  const api = useContext(ApiContext);
  if (!api) throw new Error('ApiContext is missing');
  return api;
};
