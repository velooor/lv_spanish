import { describe, expect, it, vi } from 'vitest';
import { ApiError, httpApi } from './api.ts';
import { localDay } from './platform.ts';
import { readMode, readTopics } from './screens/prefs.ts';
import { fakePlatform } from './testing/fakes.tsx';

const ok = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('httpApi', () => {
  it('calls every endpoint of docs/API.md', async () => {
    const f = vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(() => ok({}));
    const api = httpApi('https://x.dev', f);
    await api.topics();
    await api.createTopic('T');
    await api.updateTopic(1, { position: 0 });
    await api.deleteTopic(1);
    await api.createWord({ es: 'a', ru: 'b', topicId: null });
    await api.words('none');
    await api.updateWord(4, { es: 'a', ru: 'b', topicId: 1 });
    await api.deleteWord(4);
    await api.importItems('words', 1, [], true);
    await api.prompts();
    await api.savePrompt('verbs', 'p');
    await api.schemas();
    await api.session([1, 2], 'match', '2026-12-14');
    await api.answer('2026-12-14', []);
    await api.stats('2026-12-14');
    expect(f.mock.calls.map(([u, i]) => `${i?.method ?? ''} ${u}`)).toEqual([
      'GET https://x.dev/api/topics',
      'POST https://x.dev/api/topics',
      'PATCH https://x.dev/api/topics/1',
      'DELETE https://x.dev/api/topics/1',
      'POST https://x.dev/api/words',
      'GET https://x.dev/api/words?topic=none',
      'PUT https://x.dev/api/words/4',
      'DELETE https://x.dev/api/words/4',
      'POST https://x.dev/api/import/words',
      'GET https://x.dev/api/prompts',
      'PUT https://x.dev/api/prompts/verbs',
      'GET https://x.dev/api/schemas',
      'GET https://x.dev/api/session?topics=1,2&mode=match&today=2026-12-14',
      'POST https://x.dev/api/answers',
      'GET https://x.dev/api/stats?today=2026-12-14',
    ]);
    expect(f.mock.calls[1]?.[1]?.body).toBe('{"title":"T"}');
  });

  it('turns an error response into ApiError with issues', async () => {
    const api = httpApi('', () =>
      ok({ error: 'Invalid request', issues: [{ path: 'title', message: 'x' }] }, 400),
    );
    const err = await api.topics().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      message: 'Invalid request',
      status: 400,
      issues: [{ path: 'title' }],
    });
    const bare = httpApi('', () => Promise.resolve(new Response('oops', { status: 502 })));
    await expect(bare.topics()).rejects.toThrow('HTTP 502');
  });
});

describe('platform and prefs', () => {
  it('formats the local day', () => {
    expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('reads only valid saved choices', () => {
    const p = fakePlatform();
    expect(readTopics(p)).toBeNull();
    p.store.set('lvs.topics', '{bad');
    expect(readTopics(p)).toBeNull();
    p.store.set('lvs.topics', '["a"]');
    expect(readTopics(p)).toBeNull();
    p.store.set('lvs.topics', '[3]');
    expect(readTopics(p)).toEqual([3]);
    p.store.set('lvs.mode', 'nope');
    expect(readMode(p)).toBe('mixed');
  });
});
