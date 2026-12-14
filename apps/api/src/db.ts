/**
 * The slice of Cloudflare D1 the app uses. Production passes the real binding; tests pass
 * `sqliteD1` (node:sqlite) from testing/sqliteD1.ts. docs/ADR 0002.
 */
export type Param = string | number | null;

// The generic result types mirror Cloudflare's D1 API, where T is the caller's row type.
/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters */
export interface D1Statement {
  bind: (...values: Param[]) => D1Statement;
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  run: () => Promise<{ meta: { last_row_id: number; changes: number } }>;
}
/* eslint-enable @typescript-eslint/no-unnecessary-type-parameters */

export interface D1Like {
  prepare: (sql: string) => D1Statement;
  batch: (statements: D1Statement[]) => Promise<unknown[]>;
}

/** Small helpers over D1Like so queries read as one line. */
export const q = (db: D1Like) => ({
  all: async <T>(sql: string, ...p: Param[]): Promise<T[]> =>
    (
      await db
        .prepare(sql)
        .bind(...p)
        .all<T>()
    ).results,
  first: <T>(sql: string, ...p: Param[]): Promise<T | null> =>
    db
      .prepare(sql)
      .bind(...p)
      .first<T>(),
  run: async (sql: string, ...p: Param[]) =>
    (
      await db
        .prepare(sql)
        .bind(...p)
        .run()
    ).meta,
  stmt: (sql: string, ...p: Param[]) => db.prepare(sql).bind(...p),
  batch: (statements: D1Statement[]) =>
    statements.length === 0 ? Promise.resolve([]) : db.batch(statements),
});
export type Q = ReturnType<typeof q>;

/** `IN (?, ?, …)` for a list of ids. */
export const placeholders = (n: number): string => Array.from({ length: n }, () => '?').join(', ');
