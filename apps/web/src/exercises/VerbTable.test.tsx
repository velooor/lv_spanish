import type { TableExercise } from '@lvs/domain';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExerciseView } from './ExerciseView.tsx';

// The whole verb table (user, 2026-12-16: "fill the whole table").
const table: TableExercise = {
  type: 'table',
  kind: 'verb',
  itemId: 7,
  infinitive: 'tener',
  ru: 'иметь',
  tense: 'Presente',
  persons: ['yo', 'tú', 'él / ella / usted', 'nosotros', 'vosotros', 'ellos / ellas / ustedes'],
  forms: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
  tiles: ['tienes', 'teno', 'tengo', 'tiene', 'tenemos', 'tenéis', 'tienen', 'tenes'],
};

const setup = (t: TableExercise = table) => {
  const onAnswers = vi.fn();
  const onNext = vi.fn();
  render(<ExerciseView exercise={t} onAnswers={onAnswers} onNext={onNext} />);
  return { onAnswers, onNext };
};

const tile = (name: string) => screen.getByRole('button', { name });
const key = (code: string, k = code) => {
  fireEvent.keyDown(document.body, { code, key: k });
};

describe('VerbTable', () => {
  it('fills the rows top-down by tapping, takes a tile back, and answers every person', () => {
    const { onAnswers } = setup();
    expect(screen.getByText('Presente · иметь')).toBeInTheDocument();
    const check = screen.getByRole('button', { name: 'Проверить' });
    expect(check).toBeDisabled();

    fireEvent.click(tile('teno'));
    expect(screen.getByRole('button', { name: 'yo: teno' })).toBeInTheDocument();
    // Tapping a filled row empties it again.
    fireEvent.click(screen.getByRole('button', { name: 'yo: teno' }));
    expect(screen.getByRole('button', { name: 'yo: пусто' })).toBeDisabled();

    for (const f of ['tengo', 'tiene', 'tienes', 'tenemos', 'tenéis', 'tienen'])
      fireEvent.click(tile(f));
    expect(tile('tengo')).toBeDisabled();
    fireEvent.click(check);
    expect(onAnswers).toHaveBeenCalledWith(
      table.forms.map((_, i) => ({
        kind: 'verb',
        itemId: 7,
        direction: `p${String(i)}`,
        correct: i !== 1 && i !== 2,
      })),
    );
    // The two swapped rows show the right forms; the tiles are gone.
    expect(screen.getByText('tienes', { selector: '.verb-right' })).toBeInTheDocument();
    expect(screen.getByText('tiene', { selector: '.verb-right' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'teno' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Дальше' })).toBeInTheDocument();
  });

  it('runs on the keyboard: digits put tiles, Backspace takes back, Enter checks and goes on', () => {
    vi.useFakeTimers();
    const { onAnswers, onNext } = setup();
    key('Digit2'); // teno
    key('Backspace', 'Backspace');
    expect(screen.getByRole('button', { name: 'yo: пусто' })).toBeInTheDocument();
    for (const d of [3, 1, 4, 5, 6, 7]) key(`Digit${String(d)}`);
    key('Digit9'); // no such tile
    key('Enter', 'Enter');
    expect(onAnswers.mock.calls[0]?.[0]).toHaveLength(6);
    expect((onAnswers.mock.calls[0]?.[0] as { correct: boolean }[]).every((a) => a.correct)).toBe(
      true,
    );
    // All right: it goes on by itself.
    act(() => {
      vi.runAllTimers();
    });
    expect(onNext).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('does not check an unfinished table, and Enter after a check goes on', () => {
    const { onAnswers, onNext } = setup();
    key('Enter', 'Enter');
    expect(onAnswers).not.toHaveBeenCalled();
    for (const d of [2, 3, 1, 4, 5, 6]) key(`Digit${String(d)}`);
    key('Enter', 'Enter');
    expect(onAnswers).toHaveBeenCalledTimes(1);
    key('Backspace', 'Backspace');
    key('Enter', 'Enter');
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('keeps equal forms as separate tiles', () => {
    setup({
      ...table,
      forms: ['tenía', 'tenías', 'tenía', 'teníamos', 'teníais', 'tenían'],
      tiles: ['tenía', 'tenías', 'tenía', 'teníamos', 'teníais', 'tenían'],
    });
    const both = screen.getAllByRole('button', { name: 'tenía' });
    expect(both).toHaveLength(2);
    fireEvent.click(both[0]!);
    expect(both[1]).toBeEnabled();
  });
});
