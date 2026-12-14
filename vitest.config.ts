import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // A new workspace joins this list (and coverage.include) when it gets tests.
    projects: ['tools/repo', 'packages/domain', 'apps/api', 'apps/web'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'apps/*/src/**', 'tools/*/src/**'],
      exclude: ['**/*.test.*', '**/index.ts', '**/main.tsx', '**/*.d.ts'],
      reporter: ['text-summary', 'text', 'html'],
      // Floor 80 % everywhere, 90 % for a domain package (docs/CODING_STANDARDS.md §4).
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
        'packages/domain/src/**': { lines: 90, functions: 90, branches: 85, statements: 90 },
      },
    },
  },
});
