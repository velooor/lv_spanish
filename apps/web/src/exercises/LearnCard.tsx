/** Learn: tap to flip from Spanish to Russian (R6). Doesn't change progress. */
import type { LearnExercise } from '@lvs/domain';
import { useState } from 'react';
import { isGo, useKeys } from '../keys.ts';
import { Speak } from './Speak.tsx';
import { useLanguage } from '../instance.ts';

export const LearnCard = ({ card, onNext }: { card: LearnExercise; onNext: () => void }) => {
  const language = useLanguage();
  const [flipped, setFlipped] = useState(false);
  // Keyboard (R15): Space flips, Enter goes on.
  useKeys((e) => {
    if (isGo(e, ' ')) {
      e.preventDefault();
      setFlipped((f) => !f);
    } else if (isGo(e, 'Enter')) {
      e.preventDefault();
      onNext();
    }
  });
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
            <span className="word" lang={language.code}>
              {card.es}
            </span>
            <span className="note">
              Нажмите, чтобы перевернуть<span className="keys-hint"> (пробел)</span>
            </span>
          </span>
          <span className="card face back" aria-hidden={!flipped}>
            <span className="kicker" lang={language.code}>
              {card.es}
            </span>
            <span className="word ru">{card.ru}</span>
            {card.note && <span className="note">{card.note}</span>}
          </span>
        </span>
      </button>
      <div className="feedback row">
        <Speak text={card.es} />
        <button type="button" className="btn grow" onClick={onNext}>
          Запомнил
          <kbd className="key" aria-hidden="true">
            Enter
          </kbd>
        </button>
      </div>
    </>
  );
};
