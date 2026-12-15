import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// User's rule (2026-12-15): every change is for both apps (Español en marcha and Krok po kroku:
// web, Worker, D1, APK) unless the user names one. Shared code therefore never hard-codes one
// app; what differs lives in the per-app files below (R18, ADR 0003).

const ROOT = join(import.meta.dirname, '../../..');
const SHARED = ['apps/web/src', 'apps/api/src', 'packages/domain/src'];
/** The files that hold what differs between the apps. */
const PER_APP = new Set([
  'apps/web/src/instances.ts',
  'packages/domain/src/language.ts',
  'packages/domain/src/verbs.ts',
  'packages/domain/src/prompts.ts',
  'packages/domain/src/schemas.ts',
]);
const ONE_APP_ONLY =
  /es-ES|pl-PL|lv-spanish|lv-polish|lv-espanol|lv-polski|lvspanish|lvpolish|Español en marcha|Krok po kroku|lang="(es|pl)"|[¡¿]/;

const sources = (dir: string): string[] =>
  readdirSync(join(ROOT, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    if (statSync(join(ROOT, rel)).isDirectory()) return name === 'testing' ? [] : sources(rel);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [rel] : [];
  });

describe('both apps from one code base (user, 2026-12-15)', () => {
  it("keeps one app's names, addresses and phrases out of shared code", () => {
    const leaks = SHARED.flatMap(sources)
      .filter((f) => !PER_APP.has(f))
      .flatMap((f) =>
        readFileSync(join(ROOT, f), 'utf8')
          .split('\n')
          .flatMap((line, i) =>
            ONE_APP_ONLY.test(line) ? [`${f}:${String(i + 1)}: ${line.trim()}`] : [],
          ),
      );
    expect(leaks).toEqual([]);
  });

  it('gives every app its icon, Worker, D1, Android flavor and CI row', () => {
    const instances = readFileSync(join(ROOT, 'apps/web/src/instances.ts'), 'utf8');
    const icons = [...instances.matchAll(/icon: '([^']+)'/g)].map((m) => m[1] ?? '');
    expect(icons).toHaveLength(2);
    for (const icon of icons) expect(existsSync(join(ROOT, 'apps/web/public', icon))).toBe(true);
    const wrangler = readFileSync(join(ROOT, 'apps/api/wrangler.jsonc'), 'utf8');
    expect(wrangler).toContain('"name": "lv-spanish"');
    expect(wrangler).toContain('"name": "lv-polish"');
    expect(wrangler).toContain('"database_name": "lv_polish"');
    const gradle = readFileSync(join(ROOT, 'apps/web/android/app/build.gradle'), 'utf8');
    expect(gradle).toContain('applicationId "dev.lvspanish.app"');
    expect(gradle).toContain('applicationId "dev.lvpolish.app"');
    const polishRes = join(ROOT, 'apps/web/android/app/src/polish/res');
    expect(readdirSync(polishRes).filter((d) => d.startsWith('mipmap-')).length).toBeGreaterThan(0);
    const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
    for (const id of ['spanish', 'polish']) expect(ci).toContain(`instance: ${id}`);
  });
});
