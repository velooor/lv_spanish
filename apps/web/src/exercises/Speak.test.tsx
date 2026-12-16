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

  it('says a whole verb table with S after the check, and each row by its own button', () => {
    const speak = vi.fn();
    const forms = ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'];
    renderWith(
      <ExerciseView
        exercise={{
          type: 'table',
          kind: 'verb',
          itemId: 1,
          infinitive: 'tener',
          ru: 'иметь',
          tense: 'Presente',
          persons: ['yo', 'tú', 'él / ella / usted', 'nosotros', 'vosotros', 'ellos / ellas'],
          forms,
          tiles: forms,
        }}
        onAnswers={vi.fn()}
        onNext={vi.fn()}
      />,
      fakeApi(),
      fakePlatform({ speak }),
    );
    // Nothing to hear before the check: it would give the forms away.
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(speak).not.toHaveBeenCalled();
    for (const f of forms) fireEvent.click(screen.getByRole('button', { name: f }));
    fireEvent.click(screen.getByRole('button', { name: 'Проверить' }));
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(
      'yo tengo, tú tienes, él tiene, nosotros tenemos, vosotros tenéis, ellos tienen',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Произнести: él tiene' }));
    expect(speak).toHaveBeenLastCalledWith('él tiene');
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
