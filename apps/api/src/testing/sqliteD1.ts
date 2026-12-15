/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters -- mirrors D1's generic API */
/** D1Like over node:sqlite for tests: same SQL, real constraints, no network (ADR 0002). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { D1Like, D1Statement, Param } from '../db.ts';

const MIGRATIONS = join(import.meta.dirname, '../../migrations');

/**
 * A fresh in-memory database with every migration applied. `seed` runs its SQL just before the
 * named migration, to test how a migration treats existing rows.
 */
export const sqliteD1 = (seed?: { before: string; sql: string }): D1Like => {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS)
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    if (seed && f.startsWith(seed.before)) db.exec(seed.sql);
    db.exec(readFileSync(join(MIGRATIONS, f), 'utf8'));
  }
  const statement = (sql: string, params: Param[] = []): D1Statement => ({
    bind: (...values) => statement(sql, values),
    all: <T>() => Promise.resolve({ results: db.prepare(sql).all(...params) as T[] }),
    first: <T>() => Promise.resolve((db.prepare(sql).get(...params) as T | undefined) ?? null),
    run: () => {
      const r = db.prepare(sql).run(...params);
      return Promise.resolve({
        meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) },
      });
    },
  });
  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      db.exec('BEGIN');
      try {
        const out: unknown[] = [];
        for (const s of statements) out.push(await s.run());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
};
