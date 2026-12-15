import { afterEach, describe, expect, it, vi } from 'vitest';

const social = vi.hoisted(() => ({
  initialize: vi.fn(() => Promise.resolve()),
  login: vi.fn(() =>
    Promise.resolve({
      provider: 'google',
      result: { responseType: 'online', idToken: 'native-jwt' },
    }),
  ),
}));
vi.mock('@capgo/capacitor-social-login', () => ({ SocialLogin: social }));

const { nativeGoogleSignIn, webGoogleSignIn } = await import('./google.ts');

describe('Google sign-in (R17)', () => {
  afterEach(() => {
    delete window.google;
  });

  it('web: draws the button and resolves with the credential', async () => {
    let callback: ((r: { credential: string }) => void) | undefined;
    const renderButton = vi.fn();
    window.google = {
      accounts: {
        id: {
          initialize: (o) => {
            expect(o.client_id).toBe('web-client');
            callback = o.callback;
          },
          renderButton,
        },
      },
    };
    const el = document.createElement('div');
    const token = webGoogleSignIn('web-client')(el);
    await vi.waitFor(() => {
      expect(renderButton).toHaveBeenCalledWith(el, expect.objectContaining({ locale: 'ru' }));
    });
    callback?.({ credential: 'web-jwt' });
    expect(await token).toBe('web-jwt');
    await expect(webGoogleSignIn('web-client')(null)).rejects.toThrow('No place');
  });

  it("web: loads Google's script when it is not there yet", async () => {
    const sign = webGoogleSignIn('web-client')(document.createElement('div'));
    const script = document.head.querySelector<HTMLScriptElement>(
      'script[src*="accounts.google.com"]',
    );
    expect(script).not.toBeNull();
    script?.onerror?.(new Event('error'));
    await expect(sign).rejects.toThrow('did not load');
  });

  it('Android: initializes once with the web client id and returns the ID token', async () => {
    const signIn = nativeGoogleSignIn('web-client');
    expect(await signIn()).toBe('native-jwt');
    await signIn();
    expect(social.initialize).toHaveBeenCalledTimes(1);
    expect(social.initialize).toHaveBeenCalledWith({ google: { webClientId: 'web-client' } });
    social.login.mockResolvedValueOnce({
      provider: 'google',
      result: { responseType: 'online', idToken: null },
    } as never);
    await expect(signIn()).rejects.toThrow('no ID token');
  });
});
