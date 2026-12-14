import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi, fakePlatform, renderWith } from '../testing/fakes.tsx';
import { ExerciseView } from './ExerciseView.tsx';
import { Speak } from './Speak.tsx';

describe('Speak (pronunciation, R16)', () => {
  it('says the Spanish on a click and with S', () => {
    const speak = vi.fn();
    renderWith(<Speak text="buenos días" />, fakeApi(), fakePlatform({ speak }));
    fireEvent.click(screen.getByRole('button', { name: 'Произнести: buenos días' }));
    fireEvent.keyDown(window, { code: 'KeyS', key: 's' });
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenLastCalledWith('buenos días');
  });

  it('is hidden where the device has no speech', () => {
    render(<Speak text="hola" />);
    expect(screen.queryByRole('button', { name: /Произнести/ })).not.toBeInTheDocument();
  });

  it('speaks the Spanish prompt of an ES → RU question', () => {
    const speak = vi.fn();
    renderWith(
      <ExerciseView
        exercise={{
          type: 'choice',
          kind: 'word',
          itemId: 1,
          direction: 'es-ru',
          prompt: 'el perro',
          note: null,
          answer: 'собака',
          options: ['собака', 'кошка', 'дом', 'книга'],
        }}
        onAnswers={vi.fn()}
        onNext={vi.fn()}
      />,
      fakeApi(),
      fakePlatform({ speak }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Произнести: el perro' }));
    expect(speak).toHaveBeenCalledWith('el perro');
  });
});
