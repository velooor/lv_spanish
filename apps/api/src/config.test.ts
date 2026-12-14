import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// wrangler.jsonc allows comments and trailing commas (Prettier writes them); strip both.
const config = JSON.parse(
  readFileSync(join(import.meta.dirname, '../wrangler.jsonc'), 'utf8')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n')
    .replace(/,(\s*[}\]])/g, '$1'),
) as {
  name: string;
  assets: { directory: string; run_worker_first: string[] };
  d1_databases: { binding: string; database_name: string; database_id: string }[];
};

describe('wrangler.jsonc (production)', () => {
  it('deploys its own Worker and database, apart from lv_banking (2026-12-14)', () => {
    expect(config.name).toBe('lv-spanish');
    const db = config.d1_databases[0]!;
    expect(db).toMatchObject({ binding: 'DB', database_name: 'lv_spanish' });
    expect(db.database_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(db.database_id).not.toBe('00000000-0000-0000-0000-000000000000');
    expect(db.database_id).not.toBe('e0b1cb3d-a181-418c-9f5a-acc81a3c30a8'); // lv-banking's
  });

  it('serves the web build and sends /api to the Worker', () => {
    expect(config.assets.directory).toBe('../web/dist');
    expect(config.assets.run_worker_first).toEqual(['/api/*']);
  });
});
