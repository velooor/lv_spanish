import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Pins the pipeline the user decided on (docs/WORKFLOW.md § CI/CD), so it can't drift silently.
const CI = readFileSync(resolve(import.meta.dirname, '../../../.github/workflows/ci.yml'), 'utf8');
const job = (name: string) => {
  const start = CI.indexOf(`\n  ${name}:\n`);
  const next = CI.slice(start + 1).search(/\n {2}[a-z-]+:\n/);
  return next === -1 ? CI.slice(start) : CI.slice(start, start + 1 + next);
};
const on = CI.slice(CI.indexOf('\non:'), CI.indexOf('\npermissions:'));

describe('CI pipeline', () => {
  it('runs on pull requests and on main only, so a PR commit is checked once', () => {
    expect(on).toContain('branches: [main]');
    expect(on).toContain('pull_request:');
  });

  it('can run any job by hand', () => {
    expect(on).toContain('options: [all, check, ai-review]');
    expect(job('check')).toContain('["all","check"]');
    expect(job('ai-review')).toContain('"all","ai-review"');
  });

  it('cancels older checks per job, never on main', () => {
    expect(CI.slice(0, CI.indexOf('\njobs:'))).not.toContain('concurrency:');
    for (const name of ['check', 'ai-review']) {
      expect(job(name)).toContain(`group: ci-${name}-\${{ github.ref }}`);
      expect(job(name)).toContain("cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}");
    }
  });

  it('checks and builds with coverage gates, keeping the coverage report', () => {
    expect(job('check')).toContain('npm run check');
    expect(job('check')).toContain('npm run build');
    expect(job('check')).toContain('if: always()');
  });

  it('runs the AI review on pull requests, with full history and a kept report', () => {
    const review = job('ai-review');
    expect(review).toContain("if: github.event_name == 'pull_request'");
    expect(review).toContain('fetch-depth: 0');
    expect(review).toContain('node tools/repo/src/aiReview.ts');
    expect(review).toContain('path: ai-review.md');
    expect(review).not.toContain('continue-on-error');
  });
});
