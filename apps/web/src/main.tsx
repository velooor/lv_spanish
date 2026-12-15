import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/onest';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ApiContext, httpApi } from './api.ts';
import { AuthContext, createAuth } from './auth.ts';
import { App } from './App.tsx';
import { browserPlatform, PlatformContext } from './platform.ts';
import './styles.css';

const platform = browserPlatform();
// Key hints show everywhere but in the Android app (R15, DESIGN.md § Keyboard).
if (platform.native) document.documentElement.dataset.native = '';

const auth = createAuth(platform.store);

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <AuthContext value={auth}>
        <ApiContext value={httpApi(import.meta.env.VITE_API_BASE ?? '', undefined, auth)}>
          <PlatformContext value={platform}>
            <App />
          </PlatformContext>
        </ApiContext>
      </AuthContext>
    </StrictMode>,
  );
