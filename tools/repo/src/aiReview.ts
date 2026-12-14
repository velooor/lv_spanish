/**
 * CI AI code review (docs/WORKFLOW.md § CI). Builds an empty temp folder holding only the frozen
 * rules, the diff and the changed files, runs Claude headless with read-only tools and a clean
 * environment, and writes ai-review.md. Exit 0 = OK, 2 = findings, 1 = could not run.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MAX_DIFF = 200_000;
export const MAX_FILE = 60_000;
export const DEFAULT_MODEL = 'claude-sonnet-5-5';
const ZERO = /^0+$/;

export interface ReviewDeps {
  env: Record<string, string | undefined>;
  git: (args: string[]) => string;
  readRepo: (rel: string) => string | undefined;
  rules: () => string;
  runClaude: (
    dir: string,
    prompt: string,
    env: Record<string, string>,
  ) => { status: number | null; out: string };
  write: (file: string, text: string) => void;
  print: (line: string) => void;
  tempDir: () => { dir: string; remove: () => void };
}

/** The commit range: base of the PR, or the push's before-SHA (zeros = new branch), else HEAD~1. */
export const reviewRange = (base: string | undefined): string =>
  base && !ZERO.test(base) ? `${base}..HEAD` : 'HEAD~1..HEAD';

/**
 * The report from its verdict line on. The model sometimes writes a sentence before the
 * contract's first line (seen on PR #3); that preamble is dropped rather than failing the job.
 */
export const fromVerdict = (out: string): string | undefined => {
  const lines = out.split('\n');
  const at = lines.findIndex((l) => /^VERDICT: (OK|FINDINGS \d+)$/.test(l.trim()));
  return at === -1 ? undefined : lines.slice(at).join('\n').trim();
};

/**
 * The Anthropic account has run out of credit: the review is skipped, not failed (user,
 * 2026-12-11), so the other checks decide. Any other failure still fails the job.
 */
export const outOfCredit = (out: string): boolean => /credit balance is too low/i.test(out);

export const parseVerdict = (out: string): 'ok' | 'findings' | undefined => {
  const first = fromVerdict(out)?.split('\n')[0]?.trim();
  if (first === 'VERDICT: OK') return 'ok';
  if (first?.startsWith('VERDICT: FINDINGS')) return 'findings';
  return undefined;
};

const cap = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}\n… [truncated at ${String(max)} chars]` : text;

/** Only PATH and the AI login variables reach the model; HOME is an empty folder. */
export const cleanEnv = (
  env: Record<string, string | undefined>,
  home: string,
): Record<string, string> => {
  const out: Record<string, string> = { HOME: home, PATH: env.PATH ?? '/usr/bin:/bin' };
  for (const k of ['ANTHROPIC_API_KEY']) if (env[k]) out[k] = env[k];
  return out;
};

export const PROMPT =
  'Review the change in this folder. Follow rules.md exactly. The diff is review.diff; the new version of each changed text file is in changed-files.txt. Answer with the output contract only.';

export const main = (deps: ReviewDeps): number => {
  const range = reviewRange(deps.env.BASE_SHA);
  const tmp = deps.tempDir();
  try {
    const diff = deps.git(['diff', '--stat', '--patch', range]);
    const names = deps
      .git(['diff', '--name-only', '--diff-filter=ACMR', range])
      .split('\n')
      .filter(Boolean);
    const files = names
      .map((n) => ({ n, text: deps.readRepo(n) }))
      .filter((f): f is { n: string; text: string } => f.text !== undefined)
      .map((f) => `===== ${f.n}\n${cap(f.text, MAX_FILE)}`)
      .join('\n\n');
    deps.write(join(tmp.dir, 'rules.md'), deps.rules());
    deps.write(join(tmp.dir, 'review.diff'), cap(diff, MAX_DIFF));
    deps.write(join(tmp.dir, 'changed-files.txt'), files);
    const r = deps.runClaude(tmp.dir, PROMPT, cleanEnv(deps.env, join(tmp.dir, 'home')));
    if (r.status !== 0 && outOfCredit(r.out)) {
      const skipped =
        'VERDICT: SKIPPED\n\nThe AI review did not run: the Anthropic account is out of credit. Top it up to review again.';
      deps.write('ai-review.md', `${skipped}\n`);
      deps.print(skipped);
      return 0;
    }
    const verdict = r.status === 0 ? parseVerdict(r.out) : undefined;
    const report = verdict
      ? (fromVerdict(r.out) ?? '')
      : `VERDICT: ERROR\n\nThe review could not run (exit ${String(r.status)}).\n\n${cap(r.out, 4000)}`;
    deps.write('ai-review.md', `${report}\n`);
    deps.print(report);
    return verdict === 'ok' ? 0 : verdict === 'findings' ? 2 : 1;
  } finally {
    tmp.remove();
  }
};

const REPO = resolve(import.meta.dirname, '..', '..', '..');

export const realDeps = (): ReviewDeps => ({
  env: process.env,
  git: (args) =>
    execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }),
  readRepo: (rel) => {
    try {
      const buf = readFileSync(join(REPO, rel));
      return buf.includes(0) ? undefined : buf.toString('utf8');
    } catch {
      return undefined;
    }
  },
  rules: () => readFileSync(join(REPO, 'tools/repo/review-rules.md'), 'utf8'),
  runClaude: (dir, prompt, env) => {
    const model = process.env.AI_REVIEW_MODEL ?? DEFAULT_MODEL;
    const args = [
      '-p',
      prompt,
      '--model',
      model,
      '--allowedTools',
      'Read,Grep,Glob',
      '--output-format',
      'text',
    ];
    const r = spawnSync('claude', args, { cwd: dir, env, encoding: 'utf8', timeout: 25 * 60_000 });
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  },
  write: (file, text) => {
    writeFileSync(file, text);
  },
  print: (line) => {
    process.stdout.write(`${line}\n`);
  },
  tempDir: () => {
    const dir = mkdtempSync(join(tmpdir(), 'ai-review-'));
    return {
      dir,
      remove: () => {
        rmSync(dir, { recursive: true, force: true });
      },
    };
  },
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main(realDeps());
}
