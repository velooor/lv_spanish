import { defineConfig } from '@playwright/test';

// Browser smoke test against the real Worker and a fresh local D1 (docs/WORKFLOW.md §10).
// Port 8790 and its own state folder keep it apart from the local preview on 8788.
const STATE = process.env.E2E_STATE ?? '../../.wrangler-e2e';

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:8790', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `rm -rf ${STATE} && npx wrangler d1 migrations apply lv_spanish --local --persist-to ${STATE} && npx wrangler dev --local --port 8790 --persist-to ${STATE} --var DEV_LOGIN:1 --var OWNER_EMAIL:e2e@example.test`,
    cwd: '../api',
    url: 'http://localhost:8790/api/topics',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
