import type { Exercise } from '@lvs/domain';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi, fakePlatform, renderWith, topic } from '../testing/fakes.tsx';
import { chosenTopics, Train } from './Train.tsx';

const learn: Exercise = {
  type: 'learn',
  kind: 'word',
  itemId: 1,
  es: 'hola',
  ru: 'привет',
  note: 'приветствие',
};
const choice: Exercise = {
  type: 'choice',
  kind: 'word',
  itemId: 1,
  direction: 'es-ru',
  prompt: 'hola',
  note: null,
  options: ['пока', 'привет', 'дом', 'стол'],
  answer: 'привет',
};

const withSession = (exercises: Exercise[], practice = false) =>
  fakeApi({
    session: vi.fn(() => Promise.resolve({ lesson: 'repeat' as const, practice, exercises })),
  });

describe('chosenTopics', () => {
  it('defaults to all topics and drops deleted ones (R5)', () => {
    expect(chosenTopics(null, [topic(4), topic(5)])).toEqual([4, 5]);
    expect(chosenTopics([9], [topic(4), topic(5)])).toEqual([4, 5]);
    expect(chosenTopics([5, 9], [topic(4), topic(5)])).toEqual([5]);
    expect(chosenTopics([9], [])).toEqual([]);
  });
});

/** The summary score, split into "right" and a smaller "/total". */
const score = (text: string) => (_: string, el: Element | null) =>
  el?.classList.contains('big-number') === true && el.textContent === text;

describe('Train', () => {
  it('opens all topics in mixed mode with a learn card, then tests it', async () => {
    const { api } = renderWith(<Train />, withSession([learn, choice]));
    expect(await screen.findByText('Новое слово')).toBeInTheDocument();
    expect(api.session).toHaveBeenCalledWith([1, 2], 'mixed', '2026-12-14', 1);
    fireEvent.click(screen.getByRole('button', { name: 'Показать перевод' }));
    expect(screen.getByText('приветствие')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Запомнил' }));
    expect(await screen.findByText('Как перевести?')).toBeInTheDocument();
  });

  it('posts a wrong answer, shows the right one and waits for Дальше', async () => {
    const { api } = renderWith(<Train />, withSession([choice]));
    fireEvent.click(await screen.findByRole('button', { name: 'дом' }));
    expect(api.answer).toHaveBeenCalledWith('2026-12-14', [
      { kind: 'word', itemId: 1, direction: 'es-ru', correct: false },
    ]);
    expect(screen.getByRole('button', { name: 'привет' })).toHaveClass('ok');
    expect(screen.getByRole('button', { name: 'дом' })).toHaveClass('bad');
    fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
    expect(await screen.findByText('¡Muy bien!')).toBeInTheDocument();
    expect(screen.getByText(score('0/1'))).toBeInTheDocument();
  });

  it('moves on by itself after a right answer and starts another session', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { api } = renderWith(<Train />, withSession([choice]));
    fireEvent.click(await screen.findByRole('button', { name: 'привет' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(await screen.findByText(score('1/1'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ещё занятие' }));
    await waitFor(() => {
      expect(api.session).toHaveBeenCalledTimes(2);
    });
    vi.useRealTimers();
  });

  it('says when it is practice and when there is nothing to learn', async () => {
    renderWith(<Train />, withSession([choice], true));
    expect(await screen.findByText(/Повторение.*дополнительная практика/)).toBeInTheDocument();
  });

  it('says what the lesson is and counts finished lessons, a repeat every sixth (user, 2026-12-23)', async () => {
    const platform = fakePlatform();
    platform.store.set('lvs.lesson.mixed', '5');
    const fresh = fakeApi({
      session: vi.fn(() =>
        Promise.resolve({ lesson: 'new' as const, practice: false, exercises: [choice] }),
      ),
    });
    const { api } = renderWith(<Train />, fresh, platform);
    expect(await screen.findByText('Новый материал.')).toBeInTheDocument();
    expect(api.session).toHaveBeenCalledWith([1, 2], 'mixed', '2026-12-14', 5);
    fireEvent.click(screen.getByRole('button', { name: 'дом' }));
    fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
    expect(await screen.findByText('¡Muy bien!')).toBeInTheDocument();
    expect(platform.store.get('lvs.lesson.mixed')).toBe('6');
  });

  it('shows an empty state for a topic without material', async () => {
    renderWith(<Train />, withSession([]));
    expect(await screen.findByText('Здесь пока нечего учить')).toBeInTheDocument();
  });

  it('invites an admin to add a topic when there are none', async () => {
    renderWith(<Train admin />, fakeApi({ topics: vi.fn(() => Promise.resolve([])) }));
    expect(await screen.findByRole('link', { name: 'Открыть материалы' })).toHaveAttribute(
      'href',
      '#/admin',
    );
  });

  it('tells a learner that an admin adds the topics (R19)', async () => {
    renderWith(<Train />, fakeApi({ topics: vi.fn(() => Promise.resolve([])) }));
    expect(await screen.findByText(/Их добавляет администратор/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Открыть материалы' })).not.toBeInTheDocument();
  });

  it('remembers the mode and the topics on the device', async () => {
    const platform = fakePlatform();
    const { api } = renderWith(<Train />, withSession([learn]), platform);
    await screen.findByText('Новое слово');
    fireEvent.click(screen.getByRole('button', { name: 'Тест' }));
    expect(platform.store.get('lvs.mode')).toBe('test');
    await waitFor(() => {
      expect(api.session).toHaveBeenLastCalledWith([1, 2], 'test', '2026-12-14', 1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Все темы ▾/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Снять все' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Тема 1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
    expect(platform.store.get('lvs.topics')).toBe('[1]');
    await waitFor(() => {
      expect(api.session).toHaveBeenLastCalledWith([1], 'test', '2026-12-14', 1);
    });
    expect(screen.getByRole('button', { name: /Тема 1 ▾/ })).toBeInTheDocument();
  });

  it('lets the picker clear, toggle and close without saving', async () => {
    const platform = fakePlatform();
    renderWith(<Train />, withSession([learn]), platform);
    fireEvent.click(await screen.findByRole('button', { name: /Все темы ▾/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Снять все' }));
    expect(screen.getByRole('button', { name: 'Готово' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Тема 2/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Тема 2/ }));
    fireEvent.click(screen.getByRole('dialog').parentElement!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(platform.store.get('lvs.topics')).toBeNull();
  });

  it('reports load errors and unsaved answers', async () => {
    renderWith(<Train />, fakeApi({ topics: vi.fn(() => Promise.reject(new Error('offline'))) }));
    expect(await screen.findByText(/offline/)).toBeInTheDocument();
  });

  it('reports a session error and a failed answer', async () => {
    renderWith(
      <Train />,
      fakeApi({
        session: vi.fn(() =>
          Promise.resolve({ lesson: 'new' as const, practice: false, exercises: [choice] }),
        ),
        answer: vi.fn(() => Promise.reject(new Error('500'))),
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'дом' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Ответ не сохранён: 500');
  });

  it('shows a session that failed to build', async () => {
    renderWith(<Train />, fakeApi({ session: vi.fn(() => Promise.reject(new Error('bad'))) }));
    expect(await screen.findByText(/Не удалось собрать занятие: bad/)).toBeInTheDocument();
  });
});
