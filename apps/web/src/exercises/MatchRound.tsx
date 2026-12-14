/** Match: tap a word, then its translation (R6). The first try of each pair is the answer. */
import type { Answer, MatchExercise } from '@lvs/domain';
import { useEffect, useMemo, useState } from 'react';
import { digitOf, isGo, useKeys } from '../keys.ts';
import { AUTO_NEXT_MS } from './Options.tsx';

interface Props {
  round: MatchExercise;
  onAnswers: (answers: Answer[]) => void;
  onNext: () => void;
}

/** A stable order for the right column that differs from the left one. */
const rotate = <T,>(xs: T[]): T[] =>
  xs.length < 2 ? xs : [...xs.slice(2), ...xs.slice(0, 2)].reverse();

export const MatchRound = ({ round, onAnswers, onNext }: Props) => {
  const right = useMemo(() => rotate(round.pairs), [round]);
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [missed, setMissed] = useState<Set<number>>(new Set());
  const [bad, setBad] = useState<number | null>(null);
  const finished = done.size === round.pairs.length;

  useEffect(() => {
    if (!finished) return;
    onAnswers(
      round.pairs.map((p) => ({
        kind: 'word',
        itemId: p.itemId,
        direction: round.direction,
        correct: !missed.has(p.itemId),
      })),
    );
    const t = setTimeout(onNext, AUTO_NEXT_MS);
    return () => {
      clearTimeout(t);
    };
    // Answers are sent once, when the round is finished.
  }, [finished]);

  const pickRight = (id: number) => {
    if (left === null) return;
    if (left === id) {
      setDone(new Set(done).add(id));
      setLeft(null);
    } else {
      setMissed(new Set(missed).add(left));
      setBad(id);
      setTimeout(() => {
        setBad(null);
      }, 350);
    }
  };
  // Keyboard (R15): 1–5 pick on the left, then 1–5 its pair on the right; Esc drops the pick.
  useKeys((e) => {
    if (finished && isGo(e, 'Enter')) {
      e.preventDefault();
      onNext();
      return;
    }
    if (e.key === 'Escape' && left !== null) {
      setLeft(null);
      return;
    }
    const d = digitOf(e);
    if (d === null) return;
    const p = (left === null ? round.pairs : right)[d - 1];
    if (!p || done.has(p.itemId)) return;
    e.preventDefault();
    if (left === null) setLeft(p.itemId);
    else pickRight(p.itemId);
  });
  const esLeft = round.direction === 'es-ru';
  const key = (i: number, side: 'left' | 'right') =>
    (side === 'left') === (left === null) && (
      <kbd className="key" aria-hidden="true">
        {i + 1}
      </kbd>
    );
  return (
    <section className="card" aria-label="Соедините пары">
      <div className="kicker">Соедините пары</div>
      <div className="match-grid">
        <div className="match-col">
          {round.pairs.map((p, i) => (
            <button
              key={p.itemId}
              type="button"
              className={`tile ${esLeft ? 'es' : ''} ${left === p.itemId ? 'picked' : ''} ${done.has(p.itemId) ? 'done' : ''}`}
              aria-pressed={left === p.itemId}
              onClick={() => {
                setLeft(p.itemId);
              }}
            >
              {key(i, 'left')}
              {p.left}
            </button>
          ))}
        </div>
        <div className="match-col">
          {right.map((p, i) => (
            <button
              key={p.itemId}
              type="button"
              className={`tile ${esLeft ? '' : 'es'} ${done.has(p.itemId) ? 'done' : ''} ${bad === p.itemId ? 'bad' : ''}`}
              onClick={() => {
                pickRight(p.itemId);
              }}
            >
              {key(i, 'right')}
              {p.right}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
