import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { blockedRefs, main } from './protectMain.js';

const sha = 'a'.repeat(64);
const zero = '0'.repeat(64);

describe('pre-push protection of main', () => {
  it('refuses pushes and deletions of main, allows other branches', () => {
    expect(blockedRefs(`refs/heads/main ${sha} refs/heads/main ${zero}\n`)).toEqual([
      'refs/heads/main',
    ]);
    expect(blockedRefs(`(delete) ${zero} refs/heads/main ${sha}\n`)).toEqual(['refs/heads/main']);
    expect(blockedRefs(`refs/heads/x ${sha} refs/heads/main ${sha}\n`)).toEqual([
      'refs/heads/main',
    ]);
    expect(blockedRefs(`refs/heads/feat/a ${sha} refs/heads/feat/a ${zero}\n`)).toEqual([]);
    expect(blockedRefs(`refs/heads/main-docs ${sha} refs/heads/main-docs ${zero}\n`)).toEqual([]);
    expect(blockedRefs('')).toEqual([]);
  });

  it('explains what to do instead and fails the push', () => {
    const log = vi.fn();
    expect(main(`refs/heads/main ${sha} refs/heads/main ${sha}`, log)).toBe(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('pull request'));
    expect(main(`refs/heads/feat/a ${sha} refs/heads/feat/a ${sha}`, log)).toBe(0);
  });

  it('runs from the tracked pre-push hook before lefthook, which it cannot rely on', () => {
    const root = resolve(import.meta.dirname, '../../..');
    const hook = readFileSync(resolve(root, '.githooks/pre-push'), 'utf8');
    expect(hook.indexOf('protectMain.ts')).toBeGreaterThan(0);
    expect(hook.indexOf('protectMain.ts')).toBeLessThan(hook.indexOf('lefthook run pre-push'));
    expect(hook).toContain('|| exit 1');
    const pkg = readFileSync(resolve(root, 'package.json'), 'utf8');
    expect(pkg).toContain('"prepare": "git config core.hooksPath .githooks');
    expect(readFileSync(resolve(root, 'lefthook.yml'), 'utf8')).toContain('no_auto_install: true');
  });
});
