/** Switching screens does not break the session in progress (user, 2026-12-15; web and Android). */
import type { Exercise } from '@lvs/domain';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App.tsx';
import { type Offline, OfflineContext } from '../offline/offline.ts';
import { fakeApi, renderWith, topic } from '../testing/fakes.tsx';

const choice = (n: number): Exercise => ({
  type: 'choice',
  kind: 'word',
  itemId: n,
  direction: 'es-ru',
  prompt: `es${String(n)}`,
  note: null,
  options: [`ru${String(n)}`, 'x', 'y', 'z'],
  answer: `ru${String(n)}`,
});

const go = (hash: string) => {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
};

const setup = () => {
  window.location.hash = '#/train';
  const api = fakeApi({
    topics: vi.fn(() => Promise.resolve([topic(1)])),
    session: vi.fn(() =>
      Promise.resolve({
        lesson: 'new' as const,
        practice: false,
        exercises: [choice(1), choice(2), choice(3)],
      }),
    ),
  });
  renderWith(<App />, api);
  return api;
};

describe('the session in progress', () => {
  it('resumes after the answered exercise when coming back', async () => {
    const api = setup();
    fireEvent.click(await screen.findByRole('button', { name: 'ru1' }));
    go('#/stats');
    await screen.findByRole('heading', { name: 'Прогресс' });
    go('#/train');
    // The same session (not built again), at exercise 2, with the first answer kept on the runway.
    expect(await screen.findByText('es2')).toBeInTheDocument();
    expect(screen.getByText('2/3')).toBeInTheDocument();
    expect(document.querySelectorAll('.runway .mark.ok')).toHaveLength(1);
    expect(api.session).toHaveBeenCalledTimes(1);
    expect(api.answer).toHaveBeenCalledTimes(1);
  });

  it('comes back to the same exercise when it was not answered yet', async () => {
    const api = setup();
    expect(await screen.findByText('es1')).toBeInTheDocument();
    go('#/settings');
    await screen.findByRole('heading', { name: 'Настройки' });
    go('#/train');
    expect(await screen.findByText('es1')).toBeInTheDocument();
    expect(api.session).toHaveBeenCalledTimes(1);
  });

  it('starts afresh after «Ещё раз» and for another mode', async () => {
    const api = setup();
    // A right answer moves on by itself.
    for (const n of [1, 2, 3])
      fireEvent.click(
        await screen.findByRole('button', { name: `ru${String(n)}` }, { timeout: 3000 }),
      );
    fireEvent.click(await screen.findByRole('button', { name: /Ещё/ }, { timeout: 3000 }));
    expect(await screen.findByText('es1')).toBeInTheDocument();
    await waitFor(() => {
      expect(api.session).toHaveBeenCalledTimes(2);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Тест' }));
    await waitFor(() => {
      expect(api.session).toHaveBeenCalledTimes(3);
    });
  });
});

describe('leaving Учить in the Android app (user, 2026-12-15)', () => {
  it('sends the answers at once, and only when leaving Учить', async () => {
    window.location.hash = '#/train';
    const sync = vi.fn(() => Promise.resolve());
    const status = { online: true, pending: 0, syncedAt: null, syncing: false };
    const offline: Offline = {
      api: fakeApi(),
      sync,
      status: () => status,
      subscribe: () => () => undefined,
      start: () => () => undefined,
    };
    renderWith(
      <OfflineContext value={offline}>
        <App />
      </OfflineContext>,
    );
    await screen.findByText('Здесь пока нечего учить');
    expect(sync).not.toHaveBeenCalled();
    go('#/stats');
    await waitFor(() => {
      expect(sync).toHaveBeenCalledTimes(1);
    });
    go('#/settings');
    go('#/train');
    expect(sync).toHaveBeenCalledTimes(1);
  });
});
