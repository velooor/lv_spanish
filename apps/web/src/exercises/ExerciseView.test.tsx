import type { Exercise } from '@lvs/domain';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExerciseView } from './ExerciseView.tsx';

const setup = (exercise: Exercise) => {
  const onAnswers = vi.fn();
  const onNext = vi.fn();
  render(<ExerciseView exercise={exercise} onAnswers={onAnswers} onNext={onNext} />);
  return { onAnswers, onNext };
};

describe('ExerciseView', () => {
  it('asks RU → ES with Spanish options', () => {
    const { onAnswers } = setup({
      type: 'choice',
      kind: 'word',
      itemId: 2,
      direction: 'ru-es',
      prompt: 'дом',
      note: 'f.',
      options: ['la casa', 'el libro'],
      answer: 'la casa',
    });
    expect(screen.getByText('¿Cómo se dice?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'el libro' }));
    expect(onAnswers).toHaveBeenCalledWith([
      { kind: 'word', itemId: 2, direction: 'ru-es', correct: false },
    ]);
    expect(screen.getByText('f.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'la casa' })).toBeDisabled();
  });

  it('fills a grammar gap and explains the rule', () => {
    const { onAnswers, onNext } = setup({
      type: 'gap',
      kind: 'grammar',
      itemId: 3,
      direction: 'gap',
      before: 'Yo ',
      after: ' estudiante.',
      options: ['estoy', 'soy'],
      answer: 'soy',
      hint: 'Я студент.',
      explanation: 'ser — профессия',
    });
    // The translation shows before answering, once (user, 2026-12-15); the explanation only after.
    expect(screen.getByText('Я студент.')).toHaveClass('note');
    expect(screen.queryByText('ser — профессия')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'estoy' }));
    expect(screen.getAllByText('Я студент.')).toHaveLength(1);
    expect(onAnswers).toHaveBeenCalledWith([
      { kind: 'grammar', itemId: 3, direction: 'gap', correct: false },
    ]);
    expect(screen.getByText('ser — профессия')).toBeInTheDocument();
    expect(screen.getByText('Я студент.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
    expect(onNext).toHaveBeenCalled();
  });

  it('asks for a verb form', () => {
    const { onAnswers } = setup({
      type: 'verb',
      kind: 'verb',
      itemId: 4,
      direction: 'p0',
      infinitive: 'tener',
      ru: 'иметь',
      tense: 'Presente',
      person: 'yo',
      options: ['tengo', 'teno'],
      answer: 'tengo',
    });
    expect(screen.getByText('Presente · иметь')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'tengo' }));
    expect(onAnswers).toHaveBeenCalledWith([
      { kind: 'verb', itemId: 4, direction: 'p0', correct: true },
    ]);
  });

  it('matches pairs; a wrong first try counts as a miss', () => {
    vi.useFakeTimers();
    const { onAnswers, onNext } = setup({
      type: 'match',
      kind: 'word',
      direction: 'es-ru',
      pairs: [
        { itemId: 1, left: 'hola', right: 'привет' },
        { itemId: 2, left: 'casa', right: 'дом' },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: 'привет' }));
    fireEvent.click(screen.getByRole('button', { name: 'hola' }));
    fireEvent.click(screen.getByRole('button', { name: 'дом' }));
    expect(screen.getByRole('button', { name: 'дом' })).toHaveClass('bad');
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fireEvent.click(screen.getByRole('button', { name: 'привет' }));
    fireEvent.click(screen.getByRole('button', { name: 'casa' }));
    fireEvent.click(screen.getByRole('button', { name: 'дом' }));
    expect(onAnswers).toHaveBeenCalledWith([
      { kind: 'word', itemId: 1, direction: 'es-ru', correct: false },
      { kind: 'word', itemId: 2, direction: 'es-ru', correct: true },
    ]);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onNext).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('flips a learn card back and forth', () => {
    const { onNext } = setup({
      type: 'learn',
      kind: 'word',
      itemId: 1,
      es: 'hola',
      ru: 'привет',
      note: null,
    });
    const card = screen.getByRole('button', { name: 'Показать перевод' });
    fireEvent.click(card);
    expect(card).toHaveClass('flipped');
    fireEvent.click(screen.getByRole('button', { name: 'Показать по-испански' }));
    expect(card).not.toHaveClass('flipped');
    fireEvent.click(screen.getByRole('button', { name: 'Запомнил' }));
    expect(onNext).toHaveBeenCalled();
  });
});
