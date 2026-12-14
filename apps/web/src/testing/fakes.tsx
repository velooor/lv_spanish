/** A fake Api and Platform for screen tests (no network). */
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Kind } from '@lvs/domain';
import { vi } from 'vitest';
import { type Api, ApiContext, type Topic } from '../api.ts';
import { type Platform, PlatformContext } from '../platform.ts';
import { ToastProvider } from '../toast.tsx';

export const topic = (id: number, title = `Тема ${String(id)}`): Topic => ({
  id,
  title,
  position: id - 1,
  words: 3,
  grammar: 1,
  verbs: 0,
});

export const fakeApi = (over: Partial<Api> = {}): Api => ({
  topics: vi.fn(() => Promise.resolve([topic(1), topic(2)])),
  createTopic: vi.fn((title: string) => Promise.resolve({ ...topic(3), title })),
  updateTopic: vi.fn((id: number) => Promise.resolve(topic(id))),
  deleteTopic: vi.fn(() => Promise.resolve()),
  createWord: vi.fn((w: Parameters<Api['createWord']>[0]) =>
    Promise.resolve({ id: 9, es: w.es, ru: w.ru, note: null, topicId: w.topicId }),
  ),
  words: vi.fn(() =>
    Promise.resolve([
      { id: 1, es: 'hola', ru: 'привет', note: null, topicId: 1 },
      { id: 2, es: 'el libro', ru: 'книга', note: 'm.', topicId: 1 },
    ]),
  ),
  updateWord: vi.fn((id: number, w: Parameters<Api['updateWord']>[1]) =>
    Promise.resolve({ id, es: w.es, ru: w.ru, note: w.note ?? null, topicId: w.topicId }),
  ),
  deleteWord: vi.fn(() => Promise.resolve()),
  importItems: vi.fn(() => Promise.resolve({ added: 1, items: ['hola — привет'], duplicates: [] })),
  prompts: vi.fn(() =>
    Promise.resolve([
      { kind: 'words' as const, text: 'Words prompt', updatedAt: '' },
      { kind: 'grammar' as const, text: 'Grammar prompt', updatedAt: '' },
      { kind: 'verbs' as const, text: 'Verbs prompt', updatedAt: '' },
    ]),
  ),
  savePrompt: vi.fn((kind: Kind, text: string) => Promise.resolve({ kind, text, updatedAt: '' })),
  schemas: vi.fn(() =>
    Promise.resolve([
      { kind: 'words' as const, json: '{"w":1}' },
      { kind: 'grammar' as const, json: '{"g":1}' },
      { kind: 'verbs' as const, json: '{"v":1}' },
    ]),
  ),
  session: vi.fn(() => Promise.resolve({ practice: false, exercises: [] })),
  answer: vi.fn(() => Promise.resolve()),
  stats: vi.fn(() =>
    Promise.resolve({
      topics: [],
      total: { total: 0, new: 0, learning: 0, known: 0, due: 0, struggling: 0 },
      today: { answers: 0, correct: 0 },
      accuracy: null,
    }),
  ),
  ...over,
});

export const fakePlatform = (over: Partial<Platform> = {}): Platform => {
  const store = new Map<string, string>();
  return {
    today: () => '2026-12-14',
    native: false,
    version: '42',
    latestRelease: vi.fn(() => Promise.resolve(null)),
    copy: vi.fn(() => Promise.resolve()),
    open: vi.fn(),
    store: { get: (k) => store.get(k) ?? null, set: (k, v) => store.set(k, v) },
    ...over,
  };
};

export const renderWith = (
  ui: ReactNode,
  api: Api = fakeApi(),
  platform: Platform = fakePlatform(),
) => ({
  api,
  platform,
  ...render(
    <ApiContext value={api}>
      <PlatformContext value={platform}>
        <ToastProvider>{ui}</ToastProvider>
      </PlatformContext>
    </ApiContext>,
  ),
});
