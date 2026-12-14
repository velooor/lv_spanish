/**
 * Read-only pipeline watcher for GitHub Actions (docs/WORKFLOW.md § CI).
 *   node tools/repo/src/ci.ts            state of HEAD's runs and jobs
 *   node tools/repo/src/ci.ts --wait     poll every 30 s, at most 45 min
 *   node tools/repo/src/ci.ts --log <job> [--lines n]
 * After the summary it prints the cleaned tail of every failed job's log.
 * Exit: 0 success, 1 failed, 3 still running or not found.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export interface Job {
  databaseId: number;
  name: string;
  status: string;
  conclusion: string;
}
export interface CiDeps {
  gh: (args: string[]) => string;
  head: () => string;
  sleep: (ms: number) => void;
  now: () => number;
  print: (line: string) => void;
}

const POLL_MS = 30_000;
const MAX_WAIT_MS = 45 * 60_000;

/** Drops timestamps, ANSI colours, group markers, stack frames and the runner's closing lines. */
export const cleanLog = (raw: string, lines = 40): string =>
  raw
    .split('\n')
    .map((l) => l.replace(/^[^\t]*\t[^\t]*\t/, '')) // "job\tstep\t" prefix from gh
    .map((l) => l.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z\s?/, ''))
    .map((l) => l.replace(/\x1b\[[0-9;]*m/g, '')) // eslint-disable-line no-control-regex
    .filter((l) => !/^##\[(group|endgroup)\]/.test(l))
    .filter((l) => !/^\s+at .+\(.+:\d+:\d+\)$/.test(l))
    .filter(
      (l) =>
        !/^(Post job cleanup|Cleaning up orphan processes|Evaluate and set job outputs)/.test(l),
    )
    .filter((l) => l.trim() !== '')
    .slice(-lines)
    .join('\n');

export const jobsOfHead = (d: CiDeps): Job[] | undefined => {
  const runs = JSON.parse(d.gh(['run', 'list', '--commit', d.head(), '--json', 'databaseId'])) as {
    databaseId: number;
  }[];
  if (runs.length === 0) return undefined;
  return runs.flatMap(
    (r) =>
      (JSON.parse(d.gh(['run', 'view', String(r.databaseId), '--json', 'jobs'])) as { jobs: Job[] })
        .jobs,
  );
};

export const stateOf = (jobs: Job[] | undefined): 0 | 1 | 3 => {
  if (!jobs || jobs.length === 0) return 3;
  if (jobs.some((j) => j.status !== 'completed')) return 3;
  return jobs.every((j) => ['success', 'skipped', 'neutral'].includes(j.conclusion)) ? 0 : 1;
};

const report = (d: CiDeps, jobs: Job[] | undefined): number => {
  const state = stateOf(jobs);
  if (!jobs) {
    d.print('no pipeline for HEAD yet');
    return state;
  }
  for (const j of jobs)
    d.print(`${j.name.padEnd(16)} ${j.status === 'completed' ? j.conclusion : j.status}`);
  for (const j of jobs.filter((x) => x.status === 'completed' && x.conclusion === 'failure')) {
    d.print(`--- ${j.name} (failed), log tail:`);
    d.print(cleanLog(d.gh(['run', 'view', '--job', String(j.databaseId), '--log'])));
  }
  return state;
};

export const main = (argv: readonly string[], d: CiDeps): number => {
  const logAt = argv.indexOf('--log');
  if (logAt !== -1) {
    const name = argv[logAt + 1];
    const linesAt = argv.indexOf('--lines');
    const lines = linesAt === -1 ? 40 : Number(argv[linesAt + 1]);
    const job = jobsOfHead(d)?.find((j) => j.name === name);
    if (!job) {
      d.print(`no job named ${name ?? '(missing)'} for HEAD`);
      return 3;
    }
    d.print(cleanLog(d.gh(['run', 'view', '--job', String(job.databaseId), '--log']), lines));
    return 0;
  }
  const start = d.now();
  let jobs = jobsOfHead(d);
  while (argv.includes('--wait') && stateOf(jobs) === 3 && d.now() - start < MAX_WAIT_MS) {
    d.sleep(POLL_MS);
    jobs = jobsOfHead(d);
  }
  return report(d, jobs);
};

export const realDeps: CiDeps = {
  gh: (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }),
  head: () => execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  sleep: (ms) => {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  },
  now: () => Date.now(),
  print: (line) => {
    process.stdout.write(`${line}\n`);
  },
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main(process.argv.slice(2), realDeps);
}
