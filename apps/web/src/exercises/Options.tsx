/** Answer buttons with exactly one correct (Test, Grammar, Verbs). Twin: `.option`. */
import { type ReactNode, useEffect, useState } from 'react';

export const AUTO_NEXT_MS = 800;

interface Props {
  options: string[];
  answer: string;
  /** Called once, with the first pick. */
  onResult: (correct: boolean) => void;
  onNext: () => void;
  /** Shown after a pick (explanation, hint). */
  after?: ReactNode;
  lang?: 'es' | 'ru';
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
  const state = (o: string) =>
    picked === null ? '' : o === answer ? 'ok' : o === picked ? 'bad' : '';
  return (
    <>
      <div className="options" lang={lang}>
        {options.map((o) => (
          <button
            key={o}
            type="button"
            className={`option ${state(o)}`}
            disabled={picked !== null}
            onClick={() => {
              setPicked(o);
              onResult(o === answer);
            }}
          >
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
