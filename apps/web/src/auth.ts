/**
 * The signed-in session on this device (R17). The token lives in the device's storage, so it
 * survives restarts and is wiped by uninstalling: sign-in comes back only after an install or
 * reinstall (user, 2026-12-15). An empty value means signed out.
 */
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Platform } from './platform.ts';

export const TOKEN_KEY = 'lvs.session';

export interface Auth {
  token: () => string | null;
  /** Stores a new token, or signs out with null; screens re-render. */
  set: (token: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export const createAuth = (store: Platform['store']): Auth => {
  const listeners = new Set<() => void>();
  return {
    token: () => {
      const t = store.get(TOKEN_KEY);
      return t === null || t === '' ? null : t;
    },
    set: (token) => {
      store.set(TOKEN_KEY, token ?? '');
      for (const l of listeners) l();
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
};

export const AuthContext = createContext<Auth | null>(null);

export const useAuth = (): Auth => {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthContext is missing');
  return auth;
};

/** Whether this device has a session; updates when it changes. */
export const useSignedIn = (): boolean => {
  const auth = useAuth();
  return useSyncExternalStore(auth.subscribe, () => auth.token() !== null);
};
