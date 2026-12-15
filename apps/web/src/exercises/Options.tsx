/** Answer buttons with exactly one correct (Test, Grammar, Verbs). Twin: `.option`. */
import { type ReactNode, useEffect, useState } from 'react';
import { digitOf, isGo, useKeys } from '../keys.ts';

export const AUTO_NEXT_MS = 800;

interface Props {
  options: string[];
  answer: string;
  /** Called once, with the first pick. */
  onResult: (correct: boolean) => void;
  onNext: () => void;
  /** Shown after a pick (explanation, hint). */
  after?: ReactNode;
  lang?: 'es' | 'pl' | 'ru';
}

export const Options = ({ options, answer, onResult, onNext, after, lang }: Props) => {
  const [picked, setPicked] = useState<string | null>(null);
  const right = picked === answer;
  useEffect(() => {
    if (!right) return;
    const t = setTimeout(onNext, AUTO_NEXT_MS);
    return () => {
      clearTimeout(t);
    };
  }, [right, onNext]);
  const pick = (o: string) => {
    setPicked(o);
    onResult(o === answer);
  };
  // Keyboard (R15): 1–4 pick; Enter goes on at once after any answer (no waiting after a right one).
  useKeys((e) => {
    const d = digitOf(e);
    const o = d === null ? undefined : options[d - 1];
    if (o !== undefined && picked === null) {
      e.preventDefault();
      pick(o);
    } else if (picked !== null && isGo(e, 'Enter')) {
      e.preventDefault();
      onNext();
    }
  });
  const state = (o: string) =>
    picked === null ? '' : o === answer ? 'ok' : o === picked ? 'bad' : '';
  return (
    <>
      <div className="options" lang={lang}>
        {options.map((o, i) => (
          <button
            key={o}
            type="button"
            className={`option ${state(o)}`}
            disabled={picked !== null}
            onClick={() => {
              pick(o);
            }}
          >
            <kbd className="key" aria-hidden="true">
              {i + 1}
            </kbd>
            {o}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="feedback">
          {after}
          {!right && (
            <button type="button" className="btn wide" onClick={onNext} autoFocus>
              Дальше
            </button>
          )}
        </div>
      )}
    </>
  );
};
