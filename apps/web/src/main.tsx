import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/onest';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ApiContext, httpApi } from './api.ts';
import { AuthContext, createAuth } from './auth.ts';
import { App } from './App.tsx';
import { languageFor } from '@lvs/domain';
import { InstanceContext } from './instance.ts';
import { instanceFor } from './instances.ts';
import { browserPlatform, PlatformContext } from './platform.ts';
import './styles.css';

// The app this build is (ADR 0003): VITE_INSTANCE, Spanish by default.
const instance = instanceFor(import.meta.env.VITE_INSTANCE);
const platform = browserPlatform(languageFor(instance.language).locale);
// Key hints show everywhere but in the Android app (R15, DESIGN.md § Keyboard).
if (platform.native) document.documentElement.dataset.native = '';

const auth = createAuth(platform.store);
// The web app calls its own origin; the APK calls its instance's Worker (VITE_API_BASE overrides).
const apiBase = import.meta.env.VITE_API_BASE ?? (platform.native ? instance.apiBase : '');

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <AuthContext value={auth}>
        <ApiContext value={httpApi(apiBase, undefined, auth)}>
          <PlatformContext value={platform}>
            <InstanceContext value={instance}>
              <App />
            </InstanceContext>
          </PlatformContext>
        </ApiContext>
      </AuthContext>
    </StrictMode>,
  );
