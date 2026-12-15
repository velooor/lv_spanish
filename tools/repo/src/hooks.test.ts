import { describe, expect, it } from 'vitest';
import { isMergeAction, isOffMainBase, mergeGuardOutput } from './mergeGuard.ts';
import { rememberOutput, REMINDER } from './remember.ts';
import { isPush, pushPreview } from './pushPreview.ts';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { realStopDeps, stopCheck, type Run, type StopDeps } from './stopCheck.ts';

describe('remember hook', () => {
  it('adds the reminder only for remember-style prompts', () => {
    const out = JSON.parse(rememberOutput('{"prompt":"From now on use tabs"}')) as {
      hookSpecificOutput: { additionalContext: string };
    };
    expect(out.hookSpecificOutput.additionalContext).toBe(REMINDER);
    expect(rememberOutput('{"prompt":"add a button"}')).toBe('');
    expect(rememberOutput('{}')).toBe('');
    expect(rememberOutput('not json')).toBe('');
  });
});

/** A fake world: mtimes per path (newest wins), command results, a stamp. */
const world = (over: {
  times?: Record<string, number>;
  since?: number | undefined;
  results?: Record<string, Run>;
  measure?: number;
  env?: Record<string, string>;
}) => {
  const calls: string[] = [];
  const started: string[] = [];
  let touched = 0;
  const times = over.times ?? {};
  const d: StopDeps = {
    root: '/nonexistent-root',
    newest: (rel, skip) =>
      Math.max(
        0,
        ...Object.entries(times)
          .filter(([p]) => p === rel || p.startsWith(`${rel}/`))
          .filter(([p]) => !skip?.(p))
          .map(([, t]) => t),
      ),
    lastCheck: () => ('since' in over ? over.since : 100),
    touch: () => {
      touched++;
    },
    measure: () => over.measure ?? 1,
    run: (cmd, args) => {
      const key = `${cmd} ${args.join(' ')}`;
      calls.push(key);
      return over.results?.[key] ?? { status: 0, out: '' };
    },
    start: (cmd, args) => {
      started.push(`${cmd} ${args.join(' ')}`);
    },
    env: over.env ?? {},
  };
  return { d, calls, started, touched: () => touched };
};

const message = (out: string) => (JSON.parse(out) as { systemMessage: string }).systemMessage;

describe('stop-check hook', () => {
  it('stamps on first run and is silent when nothing changed', () => {
    const first = world({ since: undefined });
    expect(stopCheck('{}', first.d)).toBe('');
    expect(first.touched()).toBe(1);
    const quiet = world({ times: { 'apps/web/src/a.ts': 50 } });
    expect(stopCheck('{}', quiet.d)).toBe('');
    expect(quiet.calls).toEqual([]);
  });

  it('blocks when code changed without docs or tests, and when tests fail', () => {
    const w = world({
      times: { 'apps/web/src/a.ts': 200 },
      results: { 'npm test': { status: 1, out: 'boom' } },
    });
    const out = JSON.parse(stopCheck('{}', w.d)) as { decision: string; reason: string };
    expect(out.decision).toBe('block');
    expect(out.reason).toContain('Unit tests fail');
    expect(out.reason).toContain('boom');
    expect(out.reason).toContain('docs/ did not');
    expect(out.reason).toContain('no test did');
  });

  it('passes when code, tests and docs moved together', () => {
    const w = world({
      times: { 'apps/web/src/a.ts': 200, 'apps/web/src/a.test.ts': 200, 'docs/PLAN.md': 200 },
    });
    expect(message(stopCheck('{}', w.d))).toContain('Local preview');
    expect(w.calls).toEqual(['npm test', 'curl -sf -o /dev/null http://localhost:8788/api/topics']);
    expect(w.touched()).toBe(1);
  });

  it("asks for the other app's twin when only one app's file changed (user's rule, 2026-12-15)", () => {
    const w = world({ times: { 'apps/web/public/icon.svg': 200 } });
    const out = JSON.parse(stopCheck('{}', w.d)) as { decision: string; reason: string };
    expect(out.decision).toBe('block');
    expect(out.reason).toContain(
      'apps/web/public/icon.svg changed, but its twin in the other app (apps/web/public/pl/icon.svg) did not',
    );
    const polishOnly = world({ times: { 'apps/web/android/app/src/polish/res/x.png': 200 } });
    expect(stopCheck('{}', polishOnly.d)).toContain('apps/web/android/app/src/main/res');
    const both = world({
      times: { 'apps/web/public/icon.svg': 200, 'apps/web/public/pl/icon.svg': 200 },
    });
    expect(stopCheck('{}', both.d)).not.toContain('twin');
  });

  it('only warns the second time (never loops) and flags size limits', () => {
    const w = world({ times: { 'CLAUDE.md': 200 }, measure: 999 });
    const out = JSON.parse(stopCheck('{"stop_hook_active":true}', w.d)) as {
      systemMessage: string;
    };
    expect(out.systemMessage).toBe(
      'Stop check (still open): CLAUDE.md is over 120 lines: move details to docs/.',
    );
    expect(w.touched()).toBe(1);
  });

  it('rebuilds a registered build when its sources are newer, and reports a failure', () => {
    const builds = [{ out: 'apps/web/dist/index.html', src: ['apps/web/src'], workspace: 'web' }];
    const w = world({
      times: {
        'apps/web/dist/index.html': 150,
        'apps/web/src/x.tsx': 160,
        'apps/web/src/x.test.tsx': 160,
        'docs/a.md': 160,
      },
      results: { 'npm run build --workspace web': { status: 1, out: 'vite error' } },
    });
    expect(stopCheck('{}', w.d, builds)).toContain(
      'automatic rebuild of apps/web/dist/index.html failed',
    );
    const fresh = world({
      times: { 'apps/web/dist/index.html': 170, 'apps/web/src/x.tsx': 160, 'docs/a.md': 160 },
    });
    expect(stopCheck('{}', fresh.d, builds)).not.toContain('rebuild');
  });

  it('keeps the local preview running when app code changed and all is green', () => {
    const changed = {
      'apps/web/src/x.tsx': 160,
      'apps/web/src/x.test.tsx': 160,
      'apps/web/dist/index.html': 170,
      'docs/a.md': 160,
    };
    const probe = 'curl -sf -o /dev/null http://localhost:8788/api/topics';
    const down = world({ times: changed, results: { [probe]: { status: 7, out: '' } } });
    expect(message(stopCheck('{}', down.d))).toContain(
      'Local preview starting: http://localhost:8788',
    );
    expect(down.started).toEqual(['npm run preview']);

    const up = world({ times: changed });
    expect(message(stopCheck('{}', up.d))).toBe(
      'Local preview (up to date): http://localhost:8788',
    );
    expect(up.started).toEqual([]);

    const toolsOnly = world({
      times: { 'tools/repo/src/a.ts': 160, 'tools/repo/src/a.test.ts': 160, 'docs/a.md': 160 },
    });
    expect(stopCheck('{}', toolsOnly.d)).toBe('');
  });

  it('skips headless AI runs', () => {
    const w = world({ times: { 'apps/a.ts': 200 }, env: { HEADLESS_AI_RUN: '1' } });
    expect(stopCheck('bad json', w.d)).toBe('');
  });
});

describe('merge guard hook (only the user sets automerge, 2026-12-13)', () => {
  it('blocks labelling a PR automerge and merging, in any spelling', () => {
    expect(isMergeAction('gh pr edit 24 --add-label automerge')).toBe(true);
    expect(isMergeAction('gh pr merge 24 --merge')).toBe(true);
    expect(isMergeAction('gh api repos/o/r/issues/24/labels -f "labels[]=automerge"')).toBe(true);
    expect(isMergeAction('gh api -X PUT repos/o/r/pulls/24/merge')).toBe(true);
  });

  it('lets ordinary PR work through', () => {
    expect(isMergeAction('gh pr edit 24 --title "x" --body-file pr.md')).toBe(false);
    expect(isMergeAction('gh pr view 24 --json labels')).toBe(false);
    expect(isMergeAction('npx vitest run tools/repo/src/automerge.test.ts')).toBe(false);
    expect(isMergeAction('git merge origin/main')).toBe(false);
  });

  it('ignores commands that only mention these words in quotes or a here-document', () => {
    expect(
      isMergeAction('git commit -m "docs: never run gh pr merge or add-label automerge"'),
    ).toBe(false);
    expect(isMergeAction("python3 - <<'EOF'\nx = 'gh pr merge 1'\nEOF")).toBe(false);
    expect(isMergeAction("cat > a.md <<'EOF'\ngh pr edit 1 --add-label automerge\nEOF")).toBe(
      false,
    );
  });

  it('answers with a deny decision, or nothing', () => {
    const out = JSON.parse(
      mergeGuardOutput('{"tool_input":{"command":"gh pr edit 1 --add-label automerge"}}'),
    ) as { hookSpecificOutput: { permissionDecision: string } };
    expect(out.hookSpecificOutput.permissionDecision).toBe('deny');
    expect(mergeGuardOutput('{"tool_input":{"command":"ls"}}')).toBe('');
    expect(mergeGuardOutput('not json')).toBe('');
  });
});

describe('merge guard: every PR targets main (2026-12-15, after #13 and #14 merged into branches)', () => {
  it('blocks creating or retargeting a PR onto another branch', () => {
    expect(isOffMainBase('gh pr create --base feat/x --head feat/y --title "t"')).toBe(true);
    expect(isOffMainBase('gh pr create -B feat/x --fill')).toBe(true);
    expect(isOffMainBase('gh pr edit 13 --base=feat/x')).toBe(true);
    const out = JSON.parse(
      mergeGuardOutput('{"tool_input":{"command":"gh pr create --base feat/x --fill"}}'),
    ) as { hookSpecificOutput: { permissionDecisionReason: string } };
    expect(out.hookSpecificOutput.permissionDecisionReason).toMatch(/base is always `main`/);
  });

  it('lets PRs on main and other commands through', () => {
    expect(isOffMainBase('gh pr create --base main --head feat/y --title "t"')).toBe(false);
    expect(isOffMainBase('gh pr create --fill')).toBe(false);
    expect(isOffMainBase('git switch -c feat/y feat/x')).toBe(false);
    expect(isOffMainBase('git commit -m "gh pr create --base feat/x"')).toBe(false);
  });
});

describe('push-preview hook (user rule, 2026-12-14)', () => {
  const deps = (results: Record<string, Run> = {}) => {
    const calls: string[] = [];
    const started: string[] = [];
    const d = {
      run: (cmd: string, args: string[]) => {
        const key = `${cmd} ${args.join(' ')}`;
        calls.push(key);
        return results[key] ?? { status: 0, out: '' };
      },
      start: (cmd: string, args: string[]) => {
        started.push(`${cmd} ${args.join(' ')}`);
      },
    };
    return { d, calls, started };
  };
  const input = (command: string) => JSON.stringify({ tool_input: { command } });
  const probe = 'curl -sf -o /dev/null http://localhost:8788/api/topics';

  it('recognises real pushes only', () => {
    expect(isPush('git push -q -u origin feat/x')).toBe(true);
    expect(isPush('git add -A && git commit -m x && git push')).toBe(true);
    expect(isPush('cd repo; git push origin HEAD')).toBe(true);
    expect(isPush('git commit -m "then git push"')).toBe(false);
    expect(isPush("echo 'git push'")).toBe(false);
    expect(isPush("cat <<'EOF'\ngit push\nEOF")).toBe(false);
    expect(isPush('git pushx')).toBe(false);
  });

  it('rebuilds after a push and starts the preview when it is down', () => {
    const w = deps({ [probe]: { status: 7, out: '' } });
    const out = JSON.parse(pushPreview(input('git push -q'), w.d)) as { systemMessage: string };
    expect(w.calls[0]).toBe('npm run build --workspace @lvs/web');
    expect(w.calls).toContain('npm run android --workspace @lvs/web');
    expect(out.systemMessage).toContain('Android synced: open apps/web/android in Android Studio');
    expect(w.started).toEqual(['npm run preview']);
    expect(out.systemMessage).toContain('Local preview starting: http://localhost:8788');
  });

  it('reports an up-to-date preview, a failed build, and stays silent otherwise', () => {
    const up = deps();
    expect(pushPreview(input('git push'), up.d)).toContain('Local preview (up to date)');
    expect(up.started).toEqual([]);
    const broken = deps({
      'npm run build --workspace @lvs/web': { status: 1, out: 'vite: error' },
    });
    expect(pushPreview(input('git push'), broken.d)).toContain(
      'web build for the local preview failed',
    );
    expect(broken.calls).not.toContain(probe);
    const noAndroid = deps({
      'npm run android --workspace @lvs/web': { status: 1, out: 'cap: error' },
    });
    const failed = JSON.parse(pushPreview(input('git push'), noAndroid.d)) as {
      systemMessage: string;
    };
    expect(failed.systemMessage).toContain('The Android build failed:\ncap: error');
    expect(pushPreview(input('git status'), up.d)).toBe('');
    expect(pushPreview('not json', up.d)).toBe('');
  });
});

describe('realStopDeps.newest (2026-12-14)', () => {
  it('ignores what git ignores, so a local Android build is not "code changed"', () => {
    const root = mkdtempSync(join(tmpdir(), 'stopcheck-'));
    spawnSync('git', ['init', '-q'], { cwd: root });
    mkdirSync(join(root, 'apps', 'gen'), { recursive: true });
    writeFileSync(join(root, '.gitignore'), 'apps/gen/\nlocal.properties\n');
    writeFileSync(join(root, 'apps', 'code.ts'), 'x');
    writeFileSync(join(root, 'apps', 'gen', 'out.js'), 'y');
    writeFileSync(join(root, 'apps', 'local.properties'), 'z');
    const old = new Date('2026-01-01T00:00:00Z');
    utimesSync(join(root, 'apps', 'code.ts'), old, old);
    const deps = realStopDeps(root, join(root, 'stamp'));
    expect(deps.newest('apps')).toBe(old.getTime());
    // cap sync rewrites these tracked files on every push, with the same content.
    writeFileSync(join(root, 'apps', 'capacitor.build.gradle'), '// generated');
    writeFileSync(join(root, 'apps', 'capacitor.settings.gradle'), '// generated');
    expect(deps.newest('apps')).toBe(old.getTime());
    rmSync(root, { recursive: true, force: true });
  });
});
