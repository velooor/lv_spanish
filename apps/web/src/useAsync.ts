import { useCallback, useEffect, useState } from 'react';

/** Load data on mount (and on `reload`), keeping the error message for the screen. */
export const useAsync = <T>(load: () => Promise<T>, deps: unknown[]) => {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const reload = useCallback(() => {
    setN((x) => x + 1);
  }, []);
  useEffect(() => {
    let live = true;
    setError(null);
    load().then(
      (d) => {
        if (live) setData(d);
      },
      (e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [...deps, n]);
  return { data, error, reload, setData };
};
