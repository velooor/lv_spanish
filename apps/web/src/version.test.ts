import { describe, expect, it, vi } from 'vitest';
import { fetchLatestTag, runOf, updateState } from './version.ts';

describe('versions (R12)', () => {
  it('reads the run number of a version or a tag', () => {
    expect(runOf('1.26')).toBe(26);
    expect(runOf('v1.26')).toBe(26);
    expect(runOf('dev')).toBeNull();
    expect(runOf('2.1')).toBeNull();
  });

  it('compares by run number, not as text (1.9 is older than 1.10)', () => {
    expect(updateState('1.9', 'v1.10')).toBe('newer');
    expect(updateState('1.26', 'v1.26')).toBe('current');
    expect(updateState('1.27', 'v1.26')).toBe('current');
    expect(updateState('dev', 'v1.26')).toBe('unknown');
    expect(updateState('1.26', null)).toBe('unknown');
  });

  it('takes the tag from GitHub, and null on any failure', async () => {
    const ok = vi.fn(() => Promise.resolve(Response.json({ tag_name: 'v1.30' })));
    expect(await fetchLatestTag(ok)).toBe('v1.30');
    expect(ok).toHaveBeenCalledWith(
      'https://api.github.com/repos/velooor/lv_spanish/releases/latest',
      expect.anything(),
    );
    expect(
      await fetchLatestTag(() => Promise.resolve(new Response('', { status: 403 }))),
    ).toBeNull();
    expect(await fetchLatestTag(() => Promise.resolve(Response.json({})))).toBeNull();
    expect(await fetchLatestTag(() => Promise.reject(new Error('offline')))).toBeNull();
  });
});
