import { act, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import { renderWith } from './testing/fakes.tsx';

describe('App', () => {
  it('opens training by default and follows the hash', async () => {
    renderWith(<App />);
    expect(screen.getByRole('link', { name: 'Español en marcha' })).toHaveAttribute(
      'href',
      '#/train',
    );
    expect(screen.getByRole('link', { name: /Учить/ })).toHaveAttribute('aria-current', 'page');
    await screen.findByText('Здесь пока нечего учить');
    for (const [hash, heading] of [
      ['#/stats', 'Прогресс'],
      ['#/admin', 'Материалы'],
      ['#/settings', 'Настройки'],
    ] as const) {
      act(() => {
        window.location.hash = hash;
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    }
  });

  it('falls back to training for an unknown hash', () => {
    window.location.hash = '#/nope';
    renderWith(<App />);
    expect(screen.getByRole('link', { name: /Учить/ })).toHaveAttribute('aria-current', 'page');
  });
});
