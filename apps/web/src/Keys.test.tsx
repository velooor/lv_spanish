import type { Exercise } from '@lvs/domain';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';
import { ExerciseView } from './exercises/ExerciseView.tsx';
import { TopicPicker } from './screens/TopicPicker.tsx';
import { Train } from './screens/Train.tsx';
import { fakeApi, renderWith } from './testing/fakes.tsx';

/** Keyboard-only use (R15): keys go by position (`code`), like a real keyboard sends them. */
const press = (code: string, key = code, target: Node | Window = document.body) =>
  fireEvent.keyDown(target, { code, key });

const setup = (exercise: Exercise) => {
  const onAnswers = vi.fn();
  const onNext = vi.fn();
  render(<ExerciseView exercise={exercise} onAnswers={onAnswers} onNext={onNext} />);
  return { onAnswers, onNext };
};

const choice: Exercise = {
  type: 'choice',
  kind: 'word',
  itemId: 2,
  direction: 'es-ru',
  prompt: 'la casa',
  note: null,
  options: ['дом', 'книга', 'друг'],
  answer: 'дом',
};

describe('keyboard (R15)', () => {
  afterEach(() => {
    vi.useRealTimers();
    window.location.hash = '';
  });

  it('answers with 1–4 and goes on with Enter after a wrong answer', () => {
    const { onAnswers, onNext } = setup(choice);
    press('Digit2', '2');
    expect(onAnswers).toHaveBeenCalledWith([
      { kind: 'word', itemId: 2, direction: 'es-ru', correct: false },
    ]);
    press('Digit1', '1');
    expect(onAnswers).toHaveBeenCalledTimes(1);
    press('Enter');
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('goes on at once with Enter after a right answer too', () => {
    const { onNext } = setup(choice);
    press('Digit1', '1');
    press('Enter');
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('takes the numpad, and nothing while typing or with a modifier', () => {
    const { onAnswers } = setup(choice);
    const field = document.createElement('input');
    document.body.append(field);
    press('Digit1', '1', field);
    fireEvent.keyDown(document.body, { code: 'Digit1', key: '1', ctrlKey: true });
    press('Digit9', '9');
    expect(onAnswers).not.toHaveBeenCalled();
    press('Numpad1', '1');
    expect(onAnswers).toHaveBeenCalledWith([expect.objectContaining({ correct: true })]);
    field.remove();
  });

  it('flips a learn card with Space and goes on with Enter', () => {
    const { onNext } = setup({
      type: 'learn',
      kind: 'word',
      itemId: 1,
      es: 'hola',
      ru: 'привет',
      note: null,
    });
    press('Space', ' ');
    expect(screen.getByRole('button', { name: 'Показать по-испански' })).toBeInTheDocument();
    press('Enter');
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('matches pairs with digits: left first, then right; Esc drops the pick', () => {
    vi.useFakeTimers();
    const { onAnswers } = setup({
      type: 'match',
      kind: 'word',
      direction: 'es-ru',
      pairs: [
        { itemId: 1, left: 'hola', right: 'привет' },
        { itemId: 2, left: 'casa', right: 'дом' },
      ],
    });
    // The right column is [дом, привет].
    press('Digit1', '1');
    expect(screen.getByRole('button', { name: 'hola' })).toHaveAttribute('aria-pressed', 'true');
    press('Escape');
    expect(screen.getByRole('button', { name: 'hola' })).toHaveAttribute('aria-pressed', 'false');
    press('Digit1', '1');
    press('Digit2', '2');
    press('Digit2', '2');
    press('Digit1', '1');
    act(() => {
      vi.runAllTimers();
    });
    expect(onAnswers).toHaveBeenCalledWith([
      expect.objectContaining({ itemId: 1, correct: true }),
      expect.objectContaining({ itemId: 2, correct: true }),
    ]);
  });

  it('switches screens with ← and →, in the nav order', () => {
    renderWith(<App />);
    press('ArrowRight', 'ArrowRight');
    expect(window.location.hash).toBe('#/stats');
    press('ArrowLeft', 'ArrowLeft');
    expect(window.location.hash).toBe('#/train');
    press('ArrowLeft', 'ArrowLeft');
    expect(window.location.hash).toBe('#/train');
  });

  it('gives the open topic picker the keyboard: it takes focus, Esc closes it', () => {
    const onClose = vi.fn();
    render(<TopicPicker topics={[]} selected={[]} onDone={vi.fn()} onClose={onClose} />);
    const sheet = screen.getByRole('dialog', { name: 'Темы' });
    expect(sheet).toHaveFocus();
    press('ArrowRight', 'ArrowRight');
    expect(window.location.hash).toBe('');
    press('Escape', 'Escape', sheet);
    expect(onClose).toHaveBeenCalled();
  });

  it('runs a whole session from the keyboard: modes with [ ], topics with T, digits and Enter', async () => {
    const api = fakeApi({
      topics: vi.fn(() =>
        Promise.resolve([
          { id: 1, title: 'Saludos', position: 1, words: 1, grammar: 0, verbs: 0 },
          { id: 2, title: 'Familia', position: 2, words: 1, grammar: 0, verbs: 0 },
        ]),
      ),
    });
    renderWith(<Train />, api);
    expect(await screen.findByRole('button', { name: 'Микс' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    press('BracketRight', ']');
    expect(screen.getByRole('button', { name: 'Карточки' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    press('BracketLeft', '[');
    press('BracketLeft', '[');
    expect(screen.getByRole('button', { name: 'Микс' })).toHaveAttribute('aria-pressed', 'true');
    press('KeyT', 't');
    const sheet = screen.getByRole('dialog', { name: 'Темы' });
    press('Digit2', '2', sheet);
    press('Enter', 'Enter', sheet);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // All topics by default; digit 2 took Familia out.
    expect(screen.getByRole('button', { name: /^Saludos ▾/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Клавиши')).toHaveTextContent('1–4ответ');
  });

  it('numbers topics only when there are at most 9: a longer list has no digit keys', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      title: `T${String(i + 1)}`,
      position: i + 1,
      words: 1,
      grammar: 0,
      verbs: 0,
    }));
    const onDone = vi.fn();
    const { unmount } = render(
      <TopicPicker topics={many} selected={[]} onDone={onDone} onClose={vi.fn()} />,
    );
    const sheet = screen.getByRole('dialog', { name: 'Темы' });
    expect(sheet.querySelectorAll('li kbd')).toHaveLength(0);
    press('Digit1', '1', sheet);
    expect(screen.getAllByRole('checkbox')[0]).not.toBeChecked();
    unmount();
    render(
      <TopicPicker topics={many.slice(0, 9)} selected={[]} onDone={onDone} onClose={vi.fn()} />,
    );
    const few = screen.getByRole('dialog', { name: 'Темы' });
    expect(few.querySelectorAll('li kbd')).toHaveLength(9);
    press('Digit1', '1', few);
    expect(screen.getAllByRole('checkbox')[0]).toBeChecked();
  });

  it('toggles all topics with A in the picker', () => {
    const onDone = vi.fn();
    render(
      <TopicPicker
        topics={[
          { id: 1, title: 'A', position: 1, words: 0, grammar: 0, verbs: 0 },
          { id: 2, title: 'B', position: 2, words: 0, grammar: 0, verbs: 0 },
        ]}
        selected={[1]}
        onDone={onDone}
        onClose={vi.fn()}
      />,
    );
    const sheet = screen.getByRole('dialog', { name: 'Темы' });
    press('KeyA', 'a', sheet);
    press('Enter', 'Enter', sheet);
    expect(onDone).toHaveBeenCalledWith([1, 2]);
  });
});
