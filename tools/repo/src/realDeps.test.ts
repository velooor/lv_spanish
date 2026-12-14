import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { realDeps as reviewDeps } from './aiReview.ts';
import { realStopDeps } from './stopCheck.ts';

// The real wiring of the hooks and the AI review, run against a throwaway folder (never the repo).
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'lvs-real-deps-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const at = (rel: string, text: string, seconds: number) => {
  const file = join(dir, rel);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  utimesSync(file, seconds, seconds);
};

describe('stop-check real deps', () => {
  it('finds the newest file, skipping build folders, dot folders and skipped paths', () => {
    at('apps/a/src/x.ts', 'x', 1000);
    at('apps/a/src/x.test.ts', 'x', 3000);
    at('apps/a/dist/out.js', 'x', 9000);
    at('apps/a/.cache/c', 'x', 9000);
    const d = realStopDeps(dir, join(dir, 'stamp'));
    expect(d.newest('apps')).toBe(3_000_000);
    expect(d.newest('apps', (p) => p.endsWith('.test.ts'))).toBe(1_000_000);
    expect(d.newest('missing')).toBe(0);
  });

  it('stamps, measures and runs commands', () => {
    const d = realStopDeps(dir, join(dir, 'stamp'));
    expect(d.lastCheck()).toBeUndefined();
    d.touch();
    expect(d.lastCheck()).toBeGreaterThan(0);
    at('CLAUDE.md', 'a\nb\nc', 1);
    expect(d.measure('CLAUDE.md', 'lines')).toBe(3);
    expect(d.measure('CLAUDE.md', 'bytes')).toBe(5);
    const r = d.run('node', ['-e', 'process.stdout.write("hi")'], 10_000);
    expect(r).toEqual({ status: 0, out: 'hi' });
    // A stamp that can't be written never throws.
    expect(() => {
      realStopDeps(dir, join(dir, 'no/such/dir/stamp')).touch();
    }).not.toThrow();
  });
});

describe('AI review real deps', () => {
  it('reads repo text files, skips binary and missing ones, and loads the frozen rules', () => {
    const d = reviewDeps();
    expect(d.readRepo('package.json')).toContain('"lv-spanish"');
    expect(d.readRepo('no/such/file')).toBeUndefined();
    expect(d.rules()).toContain('VERDICT: OK');
    expect(d.git(['--version'])).toMatch(/^git version/);
  });

  it('makes and removes its temp folder, writes files and prints', () => {
    const d = reviewDeps();
    const t = d.tempDir();
    d.write(join(t.dir, 'a.txt'), 'text');
    t.remove();
    expect(() => {
      d.write(join(t.dir, 'a.txt'), 'x');
    }).toThrow();
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    d.print('line');
    expect(out).toHaveBeenCalledWith('line\n');
  });

  it('runs the claude CLI headless in the folder it is given', () => {
    const d = reviewDeps();
    // With no claude on PATH the run fails cleanly instead of throwing.
    const r = d.runClaude(dir, 'p', { PATH: dir, HOME: dir });
    expect(r.status).not.toBe(0);
  });
});
