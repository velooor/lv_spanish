import { POLISH } from '@lvs/domain';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { checkImport } from './admin/ImportPanel.tsx';
import { App } from './App.tsx';
import { INSTANCES, instanceFor } from './instances.ts';
import { Settings } from './screens/Settings.tsx';
import { Train } from './screens/Train.tsx';
import { fakeApi, fakeAuth, fakePlatform, renderWith } from './testing/fakes.tsx';

// One code base, two apps (ADR 0003; user, 2026-12-15: "Krok po kroku", the Polish instance).

describe('instanceFor', () => {
  it('is the Spanish app unless the build names another', () => {
    expect(instanceFor(undefined)).toBe(INSTANCES.spanish);
    expect(instanceFor('')).toBe(INSTANCES.spanish);
    expect(instanceFor('polish')).toBe(INSTANCES.polish);
    expect(() => instanceFor('french')).toThrow('Unknown instance "french"');
  });

  it('gives each app its own id, APK, Worker and language', () => {
    const [es, pl] = [INSTANCES.spanish, INSTANCES.polish];
    expect(pl).toMatchObject({ title: 'Krok po kroku', language: 'pl', apk: 'lv-polski.apk' });
    expect(new Set([es.appId, pl.appId]).size).toBe(2);
    expect(new Set([es.apiBase, pl.apiBase]).size).toBe(2);
  });
});

describe('the Polish app', () => {
  const platform = () => fakePlatform({ native: true });

  it('shows its own name and icon in the top bar', () => {
    const p = platform();
    renderWith(<App />, fakeApi(), p, fakeAuth(p), INSTANCES.polish);
    const brand = screen.getByRole('link', { name: 'Krok po kroku' });
    expect(brand.querySelector('img')).toHaveAttribute('src', '/pl/icon.svg');
  });

  it('greets in Polish, marked as Polish text', async () => {
    const p = platform();
    renderWith(
      <Train />,
      fakeApi({ topics: () => Promise.resolve([]) }),
      p,
      fakeAuth(p),
      INSTANCES.polish,
    );
    expect(await screen.findByRole('heading', { name: 'Cześć!' })).toHaveAttribute('lang', 'pl');
  });

  it('downloads its own APK from the latest release', () => {
    const p = platform();
    renderWith(<Settings />, fakeApi(), p, fakeAuth(p), INSTANCES.polish);
    fireEvent.click(screen.getByRole('button', { name: 'Обновить приложение' }));
    expect(p.open).toHaveBeenCalledWith(
      'https://github.com/velooor/lv_spanish/releases/latest/download/lv-polski.apk',
    );
  });

  it('links the web page to the Polish APK', () => {
    const p = fakePlatform({ native: false });
    renderWith(<Settings />, fakeApi(), p, fakeAuth(p), INSTANCES.polish);
    expect(screen.getByRole('link', { name: /Скачать приложение/ })).toHaveAttribute(
      'href',
      'https://github.com/velooor/lv_spanish/releases/latest/download/lv-polski.apk',
    );
  });

  it('checks a Polish import on the device and sends it to the server as pasted', async () => {
    const api = fakeApi();
    const dom = { pl: 'dom', ru: 'дом', type: 'noun' };
    const r = await checkImport(api, 1, JSON.stringify({ words: [dom] }), POLISH);
    expect(api.importItems).toHaveBeenCalledWith(1, { words: [dom] }, true);
    expect(r).toMatchObject({ file: { words: [dom] } });
    const wrong = await checkImport(
      api,
      1,
      '{"words": [{"es": "el libro", "ru": "книга", "type": "noun"}]}',
      POLISH,
    );
    expect(wrong).toHaveProperty('issues');
  });
});
