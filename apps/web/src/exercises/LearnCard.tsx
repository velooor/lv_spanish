/** Learn: tap to flip from Spanish to Russian (R6). Doesn't change progress. */
import type { LearnExercise } from '@lvs/domain';
import { useState } from 'react';

export const LearnCard = ({ card, onNext }: { card: LearnExercise; onNext: () => void }) => {
  const [flipped, setFlipped] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`flip ${flipped ? 'flipped' : ''}`}
        aria-label={flipped ? 'Показать по-испански' : 'Показать перевод'}
        onClick={() => {
          setFlipped((f) => !f);
        }}
      >
        <span className="flip-inner">
          <span className="card face front">
            <span className="kicker">Новое слово</span>
            <span className="word" lang="es">
              {card.es}
            </span>
            <span className="note">Нажмите, чтобы перевернуть</span>
          </span>
          <span className="card face back" aria-hidden={!flipped}>
            <span className="kicker" lang="es">
              {card.es}
            </span>
            <span className="word ru">{card.ru}</span>
            {card.note && <span className="note">{card.note}</span>}
          </span>
        </span>
      </button>
      <div className="feedback">
        <button type="button" className="btn wide" onClick={onNext}>
          Запомнил
        </button>
      </div>
    </>
  );
};
