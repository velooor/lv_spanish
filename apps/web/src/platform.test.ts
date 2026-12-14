import { afterEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ on: false }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.on } }));

const { browserPlatform, localDay } = await import('./platform.ts');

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
