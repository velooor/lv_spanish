import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { latestApkUrl } from '../platform.ts';
import { fakeApi, fakePlatform, renderWith } from '../testing/fakes.tsx';
import { Settings } from './Settings.tsx';
import { Stats } from './Stats.tsx';

describe('Stats (R8)', () => {
  it('shows totals and a bar per topic', async () => {
    const c = { total: 4, new: 1, learning: 1, known: 2, due: 1, struggling: 1 };
    renderWith(
      <Stats />,
      fakeApi({
        stats: vi.fn(() =>
          Promise.resolve({
            topics: [{ id: 1, title: 'Saludos', ...c }],
            total: c,
            today: { answers: 7, correct: 5 },
            accuracy: 0.756,
          }),
        ),
      }),
    );
    expect(await screen.findByText('Saludos')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('76%')).toBeInTheDocument();
    expect(screen.getByText('трудные 1')).toBeInTheDocument();
    expect(screen.getByText('выучено из 4')).toBeInTheDocument();
    // Words in progress, and how one becomes known (user: "0 known although I clicked a lot").
    expect(screen.getByText(/в процессе\. Выученным слово становится/)).toBeInTheDocument();
    expect(screen.getByText(/примерно за\s+неделю/)).toBeInTheDocument();
  });

  it('handles no data and errors', async () => {
    renderWith(<Stats />);
    expect(await screen.findByText('Пока нет тем.')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('reports a failed load', async () => {
    renderWith(<Stats />, fakeApi({ stats: vi.fn(() => Promise.reject(new Error('x'))) }));
    expect(await screen.findByText(/Не удалось загрузить прогресс/)).toBeInTheDocument();
  });
});

describe('Settings (R12)', () => {
  it('links to the newest APK on the web (user, 2026-12-15)', () => {
    renderWith(<Settings />, fakeApi(), fakePlatform({ native: false }));
    expect(
      screen.getByRole('link', { name: 'Скачать приложение для Android (APK)' }),
    ).toHaveAttribute(
      'href',
      'https://github.com/velooor/lv_spanish/releases/latest/download/lv-espanol.apk',
    );
    expect(screen.queryByRole('button', { name: 'Обновить приложение' })).toBeNull();
  });

  it('offers the upgrade only in the Android app', () => {
    const platform = fakePlatform({ native: true });
    renderWith(<Settings />, fakeApi(), platform);
    expect(screen.getByText('42')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Обновить приложение' }));
    expect(platform.open).toHaveBeenCalledWith(
      'https://github.com/velooor/lv_spanish/releases/latest/download/lv-espanol.apk',
    );
    expect(latestApkUrl('lv-espanol.apk')).toMatch(
      /\/releases\/latest\/download\/lv-espanol\.apk$/,
    );
  });

  it('says when a newer version exists, and makes Upgrade the main button', async () => {
    const platform = fakePlatform({
      native: true,
      version: '1.20',
      latestRelease: vi.fn(() => Promise.resolve('v1.26')),
    });
    renderWith(<Settings />, fakeApi(), platform);
    expect(screen.getByRole('status')).toHaveTextContent('Проверяю');
    expect(await screen.findByText('Есть новая версия: 1.26.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Обновить приложение' })).not.toHaveClass('ghost');
  });

  it('says the app is current, or that the check failed', async () => {
    const current = fakePlatform({
      native: true,
      version: '1.26',
      latestRelease: vi.fn(() => Promise.resolve('v1.26')),
    });
    const { unmount } = renderWith(<Settings />, fakeApi(), current);
    expect(await screen.findByText('У вас последняя версия.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Обновить приложение' })).toHaveClass('ghost');
    unmount();
    renderWith(<Settings />, fakeApi(), fakePlatform({ native: true, version: '1.26' }));
    expect(await screen.findByText('Не удалось проверить новую версию.')).toBeInTheDocument();
  });

  it('says the web is always current', () => {
    renderWith(<Settings />);
    expect(screen.queryByRole('button', { name: 'Обновить приложение' })).not.toBeInTheDocument();
    expect(screen.getByText(/Веб-версия всегда последняя/)).toBeInTheDocument();
  });
});
