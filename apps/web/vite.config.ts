import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `npm run dev -w @lvs/web` proxies /api to the local Worker (npm run dev -w @lvs/api).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8788' } },
  build: { outDir: 'dist', emptyOutDir: true },
});
