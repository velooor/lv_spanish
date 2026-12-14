import { describe, expect, it } from 'vitest';
import { cleanLog, main, stateOf, type CiDeps, type Job } from './ci.ts';

const job = (name: string, status: string, conclusion = ''): Job => ({
  databaseId: name.length,
  name,
  status,
  conclusion,
});

const deps = (polls: (Job[] | undefined)[], log = '') => {
  const out: string[] = [];
  let i = 0;
  let clock = 0;
  const d: CiDeps = {
    gh: (args) => {
      if (args[0] === 'run' && args[1] === 'list')
        return JSON.stringify(polls[Math.min(i, polls.length - 1)] ? [{ databaseId: 1 }] : []);
      if (args.includes('--log')) return log;
      const jobs = polls[Math.min(i, polls.length - 1)] ?? [];
      i++;
      return JSON.stringify({ jobs });
    },
    head: () => 'sha',
    sleep: (ms) => {
      clock += ms;
    },
    now: () => clock,
    print: (l) => out.push(l),
  };
  return { d, out, clock: () => clock };
};

describe('CI watcher', () => {
  it('maps job states to exit codes', () => {
    expect(stateOf(undefined)).toBe(3);
    expect(stateOf([job('a', 'in_progress')])).toBe(3);
    expect(stateOf([job('a', 'completed', 'success'), job('b', 'completed', 'skipped')])).toBe(0);
    expect(stateOf([job('a', 'completed', 'failure')])).toBe(1);
  });

  it('cleans logs: prefixes, timestamps, colours, groups, stack frames, runner lines', () => {
    const raw = [
      'check\tRun tests\t2026-12-11T10:00:00.1234567Z ##[group]Run npm test',
      'check\tRun tests\t2026-12-11T10:00:01.0Z \x1b[31mFAIL\x1b[0m a.test.ts',
      '    at fn (/x/a.ts:1:2)',
      'Post job cleanup.',
      'ERROR: Job failed',
    ].join('\n');
    expect(cleanLog(raw)).toBe('FAIL a.test.ts\nERROR: Job failed');
  });

  it('waits until the run finishes and prints failed logs', () => {
    const { d, out, clock } = deps(
      [
        [job('check', 'in_progress')],
        [job('guard', 'completed', 'success'), job('check', 'completed', 'failure')],
      ],
      'check\tx\tERROR: Job failed',
    );
    expect(main(['--wait'], d)).toBe(1);
    expect(clock()).toBe(30_000);
    expect(out).toContain('--- check (failed), log tail:');
    expect(out.at(-1)).toBe('ERROR: Job failed');
  });

  it('reports a missing pipeline and a job log by name', () => {
    expect(main([], deps([undefined]).d)).toBe(3);
    const ok = deps([[job('check', 'completed', 'success')]], 'a\tb\tline');
    expect(main(['--log', 'check', '--lines', '5'], ok.d)).toBe(0);
    expect(ok.out).toEqual(['line']);
    expect(main(['--log', 'nope'], deps([[job('check', 'completed', 'success')]]).d)).toBe(3);
  });
});
