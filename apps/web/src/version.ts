/** App versions (R12): CI names them 1.<run> (ci.yml); a local build is "dev". */

/** The run number of a version or a release tag ("1.26", "v1.26"); null when it has none. */
export const runOf = (v: string): number | null => {
  const m = /^v?1\.(\d+)$/.exec(v.trim());
  return m ? Number(m[1]) : null;
};

export type UpdateState = 'newer' | 'current' | 'unknown';

/** Whether the latest release is newer than this app; unknown for a dev build or no answer. */
export const updateState = (current: string, latest: string | null): UpdateState => {
  const have = runOf(current);
  const out = latest === null ? null : runOf(latest);
  if (have === null || out === null) return 'unknown';
  return out > have ? 'newer' : 'current';
};

/** The latest release's tag from GitHub's public API (CORS is open); null when it can't be read. */
export const fetchLatestTag = async (fetcher: typeof fetch = fetch): Promise<string | null> => {
  try {
    const res = await fetcher('https://api.github.com/repos/velooor/lv_spanish/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    const tag =
      typeof body === 'object' && body !== null && 'tag_name' in body ? body.tag_name : null;
    return typeof tag === 'string' ? tag : null;
  } catch {
    return null;
  }
};
