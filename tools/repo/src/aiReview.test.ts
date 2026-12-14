import { describe, expect, it } from 'vitest';
import {
  cleanEnv,
  main,
  outOfCredit,
  parseVerdict,
  reviewRange,
  type ReviewDeps,
} from './aiReview.ts';

const fake = (claudeOut: string, status = 0, env: Record<string, string> = {}) => {
  const written: Record<string, string> = {};
  const gitCalls: string[][] = [];
  let removed = false;
  let seenEnv: Record<string, string> = {};
  const d: ReviewDeps = {
    env: { PATH: '/bin', ANTHROPIC_API_KEY: 'k', SECRET_OTHER: 'x', ...env },
    git: (args) => {
      gitCalls.push(args);
      return args.includes('--name-only') ? 'a.ts\nbin.png\n' : 'diff text';
    },
    readRepo: (rel) => (rel === 'a.ts' ? 'const a = 1;' : undefined),
    rules: () => 'RULES',
    runClaude: (_dir, _prompt, e) => {
      seenEnv = e;
      return { status, out: claudeOut };
    },
    write: (f, t) => {
      written[f] = t;
    },
    print: () => undefined,
    tempDir: () => ({
      dir: '/t',
      remove: () => {
        removed = true;
      },
    }),
  };
  return { d, written, gitCalls, removed: () => removed, env: () => seenEnv };
};

describe('AI review', () => {
  it('picks the range from the base SHA', () => {
    expect(reviewRange('abc123')).toBe('abc123..HEAD');
    expect(reviewRange('0000000000')).toBe('HEAD~1..HEAD');
    expect(reviewRange(undefined)).toBe('HEAD~1..HEAD');
  });

  it('parses the verdict line', () => {
    expect(parseVerdict('VERDICT: OK')).toBe('ok');
    expect(parseVerdict(' VERDICT: FINDINGS 2\n- **high** `a.ts:1`: x')).toBe('findings');
    expect(parseVerdict('Looks good!')).toBeUndefined();
  });

  it('skips (passes) when the Anthropic account is out of credit, and says so', () => {
    expect(outOfCredit('Credit balance is too low')).toBe(true);
    const f = fake('Credit balance is too low', 1);
    expect(main(f.d)).toBe(0);
    expect(f.written['ai-review.md']).toMatch(/^VERDICT: SKIPPED\n\n.*out of credit/);
  });

  it('still fails on any other error', () => {
    expect(main(fake('Invalid API key', 1).d)).toBe(1);
  });

  it('drops a sentence the model writes before the verdict line', () => {
    const out = 'I reviewed the whole diff.\n\nVERDICT: FINDINGS 1\n- **medium** `a.ts:1`: x';
    expect(parseVerdict(out)).toBe('findings');
    const f = fake(out);
    expect(main(f.d)).toBe(2);
    expect(f.written['ai-review.md']).toBe('VERDICT: FINDINGS 1\n- **medium** `a.ts:1`: x\n');
  });

  it('passes only PATH, HOME and the API key to the model', () => {
    expect(cleanEnv({ PATH: '/p', ANTHROPIC_API_KEY: 'k', GITHUB_TOKEN: 'g' }, '/h')).toEqual({
      HOME: '/h',
      PATH: '/p',
      ANTHROPIC_API_KEY: 'k',
    });
  });

  it('builds the review folder, writes the report and exits 0 on OK', () => {
    const f = fake('VERDICT: OK\n', 0, { BASE_SHA: 'abc' });
    expect(main(f.d)).toBe(0);
    expect(f.written['/t/rules.md']).toBe('RULES');
    expect(f.written['/t/review.diff']).toBe('diff text');
    expect(f.written['/t/changed-files.txt']).toBe('===== a.ts\nconst a = 1;');
    expect(f.written['ai-review.md']).toBe('VERDICT: OK\n');
    expect(f.gitCalls[0]).toContain('abc..HEAD');
    expect(f.env()).not.toHaveProperty('SECRET_OTHER');
    expect(f.removed()).toBe(true);
  });

  it('exits 2 on findings and 1 when the review cannot run', () => {
    expect(main(fake('VERDICT: FINDINGS 1\n- **high** `a.ts:1`: bug').d)).toBe(2);
    const broken = fake('rate limited', 1);
    expect(main(broken.d)).toBe(1);
    expect(broken.written['ai-review.md']).toMatch(/^VERDICT: ERROR/);
    expect(main(fake('no verdict here').d)).toBe(1);
  });
});
