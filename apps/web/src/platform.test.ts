import { afterEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ on: false }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.on } }));
const tts = vi.hoisted(() => ({ speak: vi.fn(() => Promise.resolve()) }));
vi.mock('@capacitor-community/text-to-speech', () => ({ TextToSpeech: tts }));

const { browserPlatform, localDay, speaker } = await import('./platform.ts');

describe('speaker (pronunciation, R16)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    tts.speak.mockClear();
  });

  it('uses the native text-to-speech in the Android app, in Spanish', () => {
    speaker(true)?.('hola');
    expect(tts.speak).toHaveBeenCalledWith({ text: 'hola', lang: 'es-ES', rate: 0.9 });
  });

  it('speaks Polish in the Polish app (ADR 0003)', () => {
    speaker(true, 'pl-PL')?.('dzień dobry');
    expect(tts.speak).toHaveBeenCalledWith({ text: 'dzień dobry', lang: 'pl-PL', rate: 0.9 });
  });

  it("uses the browser's speech on the web, with a Spanish voice when there is one", () => {
    const synth = {
      cancel: vi.fn(),
      speak: vi.fn(),
      getVoices: () => [{ lang: 'en-US' }, { lang: 'es-ES', name: 'Mónica' }],
    };
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
        voice: unknown = null;
        constructor(public text: string) {}
      },
    );
    speaker(false)?.('gracias');
    expect(synth.cancel).toHaveBeenCalled();
    expect(synth.speak).toHaveBeenCalledWith(
      expect.objectContaining({
        text: 'gracias',
        lang: 'es-ES',
        voice: { lang: 'es-ES', name: 'Mónica' },
      }),
    );
  });

  it('is absent where the browser has no speech', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    expect(speaker(false)).toBeUndefined();
    expect('speak' in browserPlatform()).toBe(false);
  });
});

describe('browserPlatform.open (R12)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    native.on = false;
  });

  it('navigates in the Android app, so Capacitor hands the link to the system browser', () => {
    native.on = true;
    const assign = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ assign } as unknown as Location);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    browserPlatform().open('https://example.test/app.apk');
    expect(assign).toHaveBeenCalledWith('https://example.test/app.apk');
    expect(open).not.toHaveBeenCalled();
  });

  it('opens a new tab on the web', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    browserPlatform().open('https://example.test/');
    expect(open).toHaveBeenCalledWith('https://example.test/', '_blank');
  });
});

describe('localDay', () => {
  it('is the local calendar day, zero-padded', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
