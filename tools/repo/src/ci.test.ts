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
    expect(on).toContain('options: [all, check, e2e, android, ai-review]');
    // Picking a job that needs check runs check too.
    expect(job('check')).toContain('["all","check","e2e","android","ai-review"]');
    expect(job('e2e')).toContain('["all","e2e"]');
    expect(job('android')).toContain('["all","android"]');
    expect(job('ai-review')).toContain('"all","ai-review"');
  });

  it('cancels older checks per job, never on main', () => {
    expect(CI.slice(0, CI.indexOf('\njobs:'))).not.toContain('concurrency:');
    for (const name of ['check', 'e2e', 'android', 'ai-review']) {
      expect(job(name)).toMatch(
        new RegExp(
          `group: ci-${name}-(\\$\\{\\{ matrix\\.instance \\}\\}-)?\\$\\{\\{ github\\.ref \\}\\}`,
        ),
      );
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
    expect(review).toContain('needs: check');
    expect(review).toContain('fetch-depth: 0');
    expect(review).toContain('node tools/repo/src/aiReview.ts');
    expect(review).toContain('path: ai-review.md');
    expect(review).not.toContain('continue-on-error');
  });

  it('runs the browser smoke test and builds an APK after the checks', () => {
    expect(job('e2e')).toContain('needs: check');
    expect(job('e2e')).toContain('npm run e2e -w @lvs/web');
    expect(job('android')).toContain('needs: check');
    expect(job('android')).toContain('assemble${FLAVOR}Release');
    expect(job('android')).toContain('path: ${{ matrix.apk }}');
  });

  it('deploys and releases on every merge to main only (user rule, 2026-12-14)', () => {
    const onMain = "if: github.event_name == 'push' && github.ref == 'refs/heads/main'";
    expect(job('deploy')).toContain(onMain);
    expect(job('deploy')).toContain('needs: [check, e2e]');
    // Shown under the repository's Deployments with the live URL (user, 2026-12-14).
    expect(job('deploy')).toContain('environment:\n      name: production');
    expect(job('deploy')).toContain(
      'npx wrangler d1 migrations apply DB --remote "${ENV_ARGS[@]}"',
    );
    expect(job('deploy')).toContain('npx wrangler deploy "${ENV_ARGS[@]}"');
    // Accounts (R17): the client id reaches the web build, the APK and the Worker; the owner email
    // is a secret; without them the deploy stops before touching production.
    expect(job('deploy')).toContain('Require the Google sign-in settings');
    expect(job('deploy')).toContain('--var "GOOGLE_CLIENT_ID:$GOOGLE_CLIENT_ID"');
    expect(job('deploy')).toContain('VITE_GOOGLE_CLIENT_ID: ${{ vars.GOOGLE_WEB_CLIENT_ID }}');
    expect(job('deploy')).toContain('wrangler secret put OWNER_EMAIL "${ENV_ARGS[@]}"');
    expect(job('deploy')).toContain('OWNER_EMAIL: ${{ secrets.OWNER_EMAIL }}');
    expect(job('android')).toContain('VITE_GOOGLE_CLIENT_ID: ${{ vars.GOOGLE_WEB_CLIENT_ID }}');
    expect(job('deploy')).toContain('cancel-in-progress: false');
    expect(job('release')).toContain(onMain);
    expect(job('release')).toContain('needs: [android, deploy]');
    // Each app's Upgrade button downloads releases/latest/download/<its apk> (platform.ts).
    expect(job('release')).toContain(
      'gh release create "v1.${{ github.run_number }}" lv-espanol.apk lv-polski.apk',
    );
    expect(job('release')).toContain('pattern: apk-*');
    expect(job('release')).toContain('gh release create');
    expect(job('release')).toContain('contents: write');
  });

  it('builds, deploys and releases both apps from one code base (ADR 0003, user 2026-12-15)', () => {
    for (const name of ['android', 'deploy']) {
      expect(job(name)).toContain('fail-fast: false');
      expect(job(name)).toContain('instance: spanish');
      expect(job(name)).toContain('instance: polish');
    }
    expect(job('android')).toContain('{ instance: spanish, flavor: Spanish, apk: lv-espanol.apk }');
    expect(job('android')).toContain('{ instance: polish, flavor: Polish, apk: lv-polski.apk }');
    expect(job('android')).toContain('VITE_INSTANCE: ${{ matrix.instance }}');
    expect(job('android')).toContain('name: apk-${{ matrix.instance }}');
    expect(job('deploy')).toContain('wrangler_env: polish');
    expect(job('deploy')).toContain('VITE_INSTANCE: ${{ matrix.instance }}');
    expect(job('deploy')).toContain('group: deploy-production-${{ matrix.instance }}');
    // A matrix job's concurrency group names the instance, or one leg would cancel the other.
    expect(job('android')).toContain('group: ci-android-${{ matrix.instance }}-${{ github.ref }}');
  });
});
