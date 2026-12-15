/** Accounts (R17) in the web app: sign-in screen, session token, sign-out. No network. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { httpApi } from './api.ts';
import { App } from './App.tsx';
import { createAuth, TOKEN_KEY } from './auth.ts';
import { Settings } from './screens/Settings.tsx';
import { SignIn } from './screens/SignIn.tsx';
import { fakeApi, fakeAuth, fakePlatform, renderWith } from './testing/fakes.tsx';

const signedOut = (over: Parameters<typeof fakePlatform>[0] = {}) => {
  const platform = fakePlatform(over);
  return { platform, auth: fakeAuth(platform, null) };
};

describe('sign-in (R17)', () => {
  it('shows only the sign-in screen without a session, then the app after signing in', async () => {
    const { platform, auth } = signedOut();
    const api = fakeApi();
    renderWith(<App />, api, platform, auth);
    expect(screen.getByRole('region', { name: 'Вход' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'ana@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Вход' })).not.toBeInTheDocument();
    });
    expect(api.signInDev).toHaveBeenCalledWith('ana@example.test');
    expect(platform.store.get(TOKEN_KEY)).toBe('dev-token');
  });

  it("draws Google's button on the web and signs in with its token", async () => {
    let target: HTMLElement | null = null;
    const googleSignIn = vi.fn((el: HTMLElement | null) => {
      target = el;
      return Promise.resolve('id-token-from-google');
    });
    const { platform, auth } = signedOut({ googleSignIn });
    const api = fakeApi();
    renderWith(<SignIn />, api, platform, auth);
    await waitFor(() => {
      expect(api.signInGoogle).toHaveBeenCalledWith('id-token-from-google');
    });
    expect(target).toHaveClass('google-button');
    expect(auth.token()).toBe('google-token');
    expect(screen.queryByLabelText(/Email/)).not.toBeInTheDocument();
  });

  it('opens the account picker in the Android app with the button or Enter', async () => {
    const googleSignIn = vi.fn(() => Promise.resolve('native-id-token'));
    const { platform, auth } = signedOut({ googleSignIn, native: true });
    const api = fakeApi();
    renderWith(<SignIn />, api, platform, auth);
    expect(googleSignIn).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'Enter', code: 'Enter' });
    await waitFor(() => {
      expect(auth.token()).toBe('google-token');
    });
    expect(googleSignIn).toHaveBeenCalledWith(null);
    expect(api.signInGoogle).toHaveBeenCalledWith('native-id-token');
  });

  it('says why sign-in failed and stays on the screen', async () => {
    const googleSignIn = vi.fn(() => Promise.reject(new Error('USER_CANCELLED')));
    const { platform, auth } = signedOut({ googleSignIn, native: true });
    renderWith(<SignIn />, fakeApi(), platform, auth);
    fireEvent.click(screen.getByRole('button', { name: /Войти через Google/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('USER_CANCELLED');
    expect(auth.token()).toBeNull();
  });

  it('shows the account in Settings and signs out', async () => {
    const { api, auth } = renderWith(<Settings />);
    expect(await screen.findByText('ana@example.test')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Выйти' }));
      await Promise.resolve();
    });
    expect(api.signOut).toHaveBeenCalled();
    expect(auth.token()).toBeNull();
  });
});

describe('session token in requests (R17)', () => {
  it('sends the token and signs out on a 401', async () => {
    const auth = createAuth(fakePlatform().store);
    auth.set('t-1');
    const f = vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(Response.json({ error: 'Sign in first' }, { status: 401 })),
    );
    const listener = vi.fn();
    auth.subscribe(listener);
    await expect(httpApi('', f, auth).topics()).rejects.toThrow('Sign in first');
    expect(f.mock.calls[0]?.[1]?.headers).toEqual({ authorization: 'Bearer t-1' });
    expect(auth.token()).toBeNull();
    expect(listener).toHaveBeenCalled();
  });

  it('calls the sign-in endpoints', async () => {
    const f = vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(Response.json({})),
    );
    const api = httpApi('https://x.dev', f);
    await api.signInGoogle('tok');
    await api.signInDev('a@b.test');
    await api.me();
    await api.signOut();
    expect(
      f.mock.calls.map(
        ([u, i]) => `${i?.method ?? ''} ${u} ${typeof i?.body === 'string' ? i.body : ''}`,
      ),
    ).toEqual([
      'POST https://x.dev/api/auth/google {"idToken":"tok"}',
      'POST https://x.dev/api/auth/dev {"email":"a@b.test"}',
      'GET https://x.dev/api/me ',
      'POST https://x.dev/api/auth/logout {}',
    ]);
  });
});
