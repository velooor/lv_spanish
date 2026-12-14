// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/dist-android/**',
      '**/coverage/**',
      '**/.wrangler/**',
      'apps/web/android/**',
      '**/*.config.*',
      'eslint.config.js',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // A pure domain core, once it exists (docs/CODING_STANDARDS.md §2): no I/O, no clock.
    files: ['packages/domain/src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', 'fetch', 'Date', 'localStorage', 'console'],
      'no-restricted-imports': ['error', { patterns: ['node:*'] }],
    },
  },
  {
    // JSX spreads one element over many lines (docs/CODING_STANDARDS.md §3).
    files: ['**/*.tsx'],
    rules: {
      'max-lines-per-function': ['warn', { max: 100, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/testing/**/*.ts', '**/test/**/*.ts'],
    rules: {
      'max-lines-per-function': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  prettier,
);
