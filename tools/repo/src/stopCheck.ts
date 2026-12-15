/**
 * Stop hook logic (docs/WORKFLOW.md § Hooks). When code changed since the last check it:
 * runs the unit tests, requires docs and tests to have changed too, checks size limits,
 * and stages new files (.gitignore decides what stays local). Blocks once, then only warns.
 * When app code changed and all is green, it keeps the local preview running and says where
 * (user's rule, 2026-12-14: "ready" means tests, docs and a localhost to review).
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, openSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

export const CODE = ['apps', 'packages', 'tools', '.claude/hooks'];
export const DOCS = ['docs', 'README.md'];
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', 'out', 'build']);
/**
 * Tracked files that `cap sync` rewrites on every push (push-preview hook) with the same content:
 * generated, never edited by hand, so never "code changed" (2026-12-14).
 */
export const GENERATED = new Set(['capacitor.build.gradle', 'capacitor.settings.gradle']);
export const LIMITS: readonly [string, 'lines' | 'bytes', number][] = [
  ['CLAUDE.md', 'lines', 120],
  ['docs/REQUIREMENTS.md', 'bytes', 25_600],
];
/** Build outputs rebuilt when their sources are newer: { out, src, workspace }. */
export const BUILDS: readonly { out: string; src: string[]; workspace: string }[] = [
  {
    out: 'apps/web/dist/index.html',
    src: ['apps/web/src', 'apps/web/index.html', 'apps/web/public', 'packages/domain/src'],
    workspace: '@lvs/web',
  },
];
/** The local preview (docs/WORKFLOW.md §9): app code it serves, and where. */
export const APP_CODE = [
  'apps/web/src',
  'apps/api/src',
  'apps/api/migrations',
  'packages/domain/src',
];
export const PREVIEW_URL = 'http://localhost:8788';

/**
 * Files that exist once per app, with their twin in the other app (R18, ADR 0003). User's rule,
 * 2026-12-15: a change is for both apps (web, Worker, D1, APK) unless the user names one.
 */
export const TWINS: readonly (readonly [string, string])[] = [
  ['apps/web/public/icon.svg', 'apps/web/public/pl/icon.svg'],
  ['apps/web/public/bg-flag.avif', 'apps/web/public/pl/bg-flag.avif'],
  ['apps/web/assets', 'apps/web/android/app/src/polish/res'],
  ['apps/web/android/app/src/main/res', 'apps/web/android/app/src/polish/res'],
];

export interface Run {
  status: number | null;
  out: string;
}
export interface StopDeps {
  root: string;
  newest: (rel: string, skip?: (path: string) => boolean) => number;
  lastCheck: () => number | undefined;
  touch: () => void;
  measure: (rel: string, unit: 'lines' | 'bytes') => number;
  run: (cmd: string, args: string[], timeoutMs: number) => Run;
  /** Starts a long-running command detached from the hook (output to a log file). */
  start: (cmd: string, args: string[]) => void;
  env: Record<string, string | undefined>;
}

const isTest = (p: string) => /\.test\.tsx?$|\/(testing|test)\//.test(p);
const isDoc = (p: string) => basename(p) === 'CLAUDE.md' || p.endsWith('.md');
const tail = (r: Run) => r.out.trim().split('\n').slice(-40).join('\n');
const newestOf = (d: StopDeps, list: string[], skip?: (p: string) => boolean) =>
  Math.max(0, ...list.map((p) => d.newest(p, skip)));

const codeProblems = (d: StopDeps, since: number): string[] => {
  const problems: string[] = [];
  if (newestOf(d, CODE, isDoc) <= since) return problems;
  const t = d.run('npm', ['test'], 170_000);
  if (t.status !== 0) problems.push(`Unit tests fail. Fix them before you finish:\n${tail(t)}`);
  if (newestOf(d, DOCS) <= since)
    problems.push(
      'Code changed but docs/ did not. Update PLAN.md and the matching doc, or say why none is needed.',
    );
  const source = newestOf(d, CODE, (p) => isDoc(p) || isTest(p));
  const tests = newestOf(d, CODE, (p) => !isTest(p));
  if (source > since && tests <= since)
    problems.push(
      'Code changed but no test did. Add one (a bug fix: one that fails without the fix), or say why none is needed.',
    );
  return problems;
};

/** One app's file changed, its twin in the other app did not. */
const twinProblems = (d: StopDeps, since: number, twins = TWINS): string[] =>
  twins.flatMap(([a, b]) => {
    const [ca, cb] = [d.newest(a) > since, d.newest(b) > since];
    if (ca === cb) return [];
    const [changed, other] = ca ? [a, b] : [b, a];
    return [
      `${changed} changed, but its twin in the other app (${other}) did not. User's rule (2026-12-15): every change is for both apps (web, Worker, D1, APK) unless the user names one. Update the twin, or say which app the user asked for.`,
    ];
  });

/** New files go under git (a learning app: no data guard, user 2026-12-14). */
const stageNewFiles = (d: StopDeps): void => {
  const ls = d.run('git', ['ls-files', '--others', '--exclude-standard', '-z'], 20_000);
  const fresh = ls.status === 0 ? ls.out.split('\0').filter(Boolean) : [];
  if (fresh.length > 0) d.run('git', ['add', '--', ...fresh], 20_000);
};

const buildProblems = (d: StopDeps, builds = BUILDS): string[] =>
  builds.flatMap((b) => {
    const out = d.newest(b.out);
    if (out === 0 || newestOf(d, b.src, isDoc) <= out) return [];
    const r = d.run('npm', ['run', 'build', '--workspace', b.workspace], 120_000);
    return r.status === 0 ? [] : [`The automatic rebuild of ${b.out} failed:\n${tail(r)}`];
  });

/** Starts the preview unless it already answers; returns the line for the user. */
export const ensurePreview = (d: Pick<StopDeps, 'run' | 'start'>): string => {
  const up = d.run('curl', ['-sf', '-o', '/dev/null', `${PREVIEW_URL}/api/topics`], 5_000);
  if (up.status === 0) return `Local preview (up to date): ${PREVIEW_URL}`;
  d.start('npm', ['run', 'preview']);
  return `Local preview starting: ${PREVIEW_URL} (log: ${join(tmpdir(), 'lv_spanish-preview.log')})`;
};

/** Returns the hook's stdout ('' = all good). */
export const stopCheck = (stdin: string, d: StopDeps, builds = BUILDS): string => {
  let input: { stop_hook_active?: boolean } = {};
  try {
    input = JSON.parse(stdin || '{}') as typeof input;
  } catch {
    /* treat as empty */
  }
  if (d.env.HEADLESS_AI_RUN) return '';
  const since = d.lastCheck();
  if (since === undefined) {
    d.touch();
    return '';
  }
  const problems = LIMITS.filter(
    ([f, unit, max]) => d.newest(f) > since && d.measure(f, unit) > max,
  ).map(([f, unit, max]) => `${f} is over ${String(max)} ${unit}: move details to docs/.`);
  problems.push(...codeProblems(d, since), ...twinProblems(d, since));
  if (existsSync(join(d.root, '.git'))) stageNewFiles(d);
  problems.push(...buildProblems(d, builds));
  if (problems.length === 0) {
    d.touch();
    return newestOf(d, APP_CODE) > since ? JSON.stringify({ systemMessage: ensurePreview(d) }) : '';
  }
  if (input.stop_hook_active) {
    d.touch();
    const first = problems.map((p) => p.split('\n')[0]).join(' | ');
    return JSON.stringify({ systemMessage: `Stop check (still open): ${first}` });
  }
  return JSON.stringify({ decision: 'block', reason: `Stop check: ${problems.join('\n\n')}` });
};

/**
 * Paths git ignores (absolute, folders without the trailing slash): build output, Gradle and IDE
 * files, local env. They change on every local build, so they are never "code changed" (2026-12-14).
 */
export const gitIgnored = (root: string): Set<string> => {
  const r = spawnSync(
    'git',
    ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '-z'],
    { cwd: root, encoding: 'utf8' },
  );
  if (r.status !== 0) return new Set();
  return new Set(
    r.stdout
      .split('\0')
      .filter(Boolean)
      .map((f) => join(root, f.replace(/\/$/, ''))),
  );
};

const walkNewest = (
  p: string,
  skip?: (path: string) => boolean,
  ignored: Set<string> = new Set(),
): number => {
  if (ignored.has(p)) return 0;
  let st;
  try {
    st = statSync(p);
  } catch {
    return 0;
  }
  if (!st.isDirectory()) return skip?.(p) || GENERATED.has(basename(p)) ? 0 : st.mtimeMs;
  let m = 0;
  for (const e of readdirSync(p)) {
    if (!SKIP_DIRS.has(e) && !e.startsWith('.'))
      m = Math.max(m, walkNewest(join(p, e), skip, ignored));
  }
  return m;
};

export const realStopDeps = (root: string, stamp: string): StopDeps => {
  let ignored: Set<string> | undefined;
  return {
    root,
    newest: (rel, skip) => walkNewest(join(root, rel), skip, (ignored ??= gitIgnored(root))),
    lastCheck: () => {
      try {
        return statSync(stamp).mtimeMs;
      } catch {
        return undefined;
      }
    },
    touch: () => {
      try {
        writeFileSync(stamp, `${new Date().toISOString()}\n`);
      } catch {
        /* status writes never throw */
      }
    },
    measure: (rel, unit) => {
      const f = join(root, rel);
      return unit === 'bytes' ? statSync(f).size : readFileSync(f, 'utf8').split('\n').length;
    },
    run: (cmd, args, timeout) => {
      const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout });
      return { status: r.status, out: `${r.stdout}${r.stderr}` };
    },
    start: (cmd, args) => {
      const log = openSync(join(tmpdir(), 'lv_spanish-preview.log'), 'a');
      spawn(cmd, args, { cwd: root, detached: true, stdio: ['ignore', log, log] }).unref();
    },
    env: process.env,
  };
};
