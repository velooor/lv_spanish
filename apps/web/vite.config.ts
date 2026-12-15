import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { type Instance, instanceFor } from './src/instances.ts';

/** index.html names the instance's title and icon, and marks <html> for its theme (ADR 0003). */
const instanceHtml = (instance: Instance): Plugin => ({
  name: 'lvs-instance-html',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html
        .replaceAll('%INSTANCE_ID%', instance.id)
        .replaceAll('%INSTANCE_TITLE%', instance.title)
        .replaceAll('%INSTANCE_ICON%', instance.icon),
  },
});

// `npm run dev -w @lvs/web` proxies /api to the local Worker (npm run dev -w @lvs/api).
// VITE_INSTANCE picks the app (spanish by default): `VITE_INSTANCE=polish npm run build -w @lvs/web`.
export default defineConfig(({ mode }) => {
  const instance = instanceFor(loadEnv(mode, process.cwd(), 'VITE_').VITE_INSTANCE);
  return {
    plugins: [react(), instanceHtml(instance)],
    server: { proxy: { '/api': 'http://localhost:8788' } },
    build: { outDir: 'dist', emptyOutDir: true },
  };
});
