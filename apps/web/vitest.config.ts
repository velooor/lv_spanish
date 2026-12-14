import react from '@vitejs/plugin-react';
import { defineProject } from 'vitest/config';

export default defineProject({
  plugins: [react()],
  test: {
    name: 'web',
    include: ['src/**/*.test.tsx', 'src/**/*.test.ts'],
    environment: 'jsdom',
    setupFiles: ['src/testing/setup.ts'],
    // Design.test.tsx reads the stylesheet as text (`?raw`); other CSS stays skipped.
    css: { include: [/styles\.css/] },
  },
});
