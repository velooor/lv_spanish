/**
 * A verb's whole table (R6 Verbs, user 2026-12-16: "fill the whole table"): tap the tiles to fill
 * the persons' rows top-down, then check. Each row is answered as its person. Twins: `.tile`
 * (MatchRound), `.option` states, `.feedback` (Options).
 */
import type { Answer, TableExercise } from '@lvs/domain';
import { useEffect, useState } from 'react';
import { useLanguage } from '../instance.ts';
import { digitOf, isGo, useKeys } from '../keys.ts';
import { AUTO_NEXT_MS } from './Options.tsx';
import { Speak } from './Speak.tsx';

interface Props {
  table: TableExercise;
  onAnswers: (answers: Answer[]) => void;
  onNext: () => void;
}

export const VerbTable = ({ table: t, onAnswers, onNext }: Props) => {
  const language = useLanguage();
  /** For each row, the index of the tile put there. */
  const [rows, setRows] = useState<(number | null)[]>(() => t.forms.map(() => null));
  const [checked, setChecked] = useState(false);
  const used = new Set(rows.filter((r) => r !== null));
  const full = rows.every((r) => r !== null);
  const rightAt = (i: number) => {
    const r = rows[i];
    return r !== null && r !== undefined && t.tiles[r] === t.forms[i];
  };
  const allRight = checked && t.forms.every((_, i) => rightAt(i));

  useEffect(() => {
    if (!allRight) return;
    const id = setTimeout(onNext, AUTO_NEXT_MS);
    return () => {
      clearTimeout(id);
    };
  }, [allRight, onNext]);

  const put = (tile: number) => {
    if (checked || used.has(tile)) return;
    const free = rows.indexOf(null);
    if (free < 0) return;
    setRows(rows.map((r, i) => (i === free ? tile : r)));
  };
  const clear = (row: number) => {
    if (!checked) setRows(rows.map((r, i) => (i === row ? null : r)));
  };
  const check = () => {
    if (!full || checked) return;
    setChecked(true);
    onAnswers(
      t.forms.map((_, i) => ({
        kind: 'verb',
        itemId: t.itemId,
        direction: `p${String(i)}`,
        correct: rightAt(i),
      })),
    );
  };

  // Keyboard (R15): 1–8 put a tile, Backspace takes the last one back, Enter checks, then goes on.
  useKeys((e) => {
    if (isGo(e, 'Enter')) {
      e.preventDefault();
      if (checked) onNext();
      else check();
      return;
    }
    if (e.key === 'Backspace' && !checked) {
      const last = rows.findLastIndex((r) => r !== null);
      if (last >= 0) {
        e.preventDefault();
        clear(last);
      }
      return;
    }
    const d = digitOf(e);
    if (d !== null && d <= t.tiles.length) {
      e.preventDefault();
      put(d - 1);
    }
  });

  /** "él tiene": the first of the person's pronouns, then the form. */
  const said = (i: number) => `${t.persons[i]?.split(' /')[0] ?? ''} ${t.forms[i] ?? ''}`;
  return (
    <section className="card" aria-label="Таблица спряжения">
      <div className="kicker">
        {t.tense} · {t.ru}
      </div>
      <div className="word" lang={language.code}>
        {t.infinitive}
      </div>
      <Rows t={t} rows={rows} checked={checked} rightAt={rightAt} said={said} onClear={clear} />
      {!checked && <Tiles tiles={t.tiles} used={used} onPut={put} />}
      <div className="feedback">
        {!checked && (
          <button type="button" className="btn wide" disabled={!full} onClick={check}>
            Проверить
          </button>
        )}
        {checked && <Speak text={t.forms.map((_, i) => said(i)).join(', ')} />}
        {checked && !allRight && (
          <button type="button" className="btn wide" onClick={onNext} autoFocus>
            Дальше
          </button>
        )}
      </div>
    </section>
  );
};

interface RowsProps {
  t: TableExercise;
  rows: (number | null)[];
  checked: boolean;
  rightAt: (i: number) => boolean;
  said: (i: number) => string;
  onClear: (row: number) => void;
}

/** The persons' rows: a slot each, then ok / bad with the right form and its 🔊 after the check. */
const Rows = ({ t, rows, checked, rightAt, said, onClear }: RowsProps) => {
  const language = useLanguage();
  const state = (i: number) => (checked ? (rightAt(i) ? 'ok' : 'bad') : '');
  return (
    <ol className="verb-table" lang={language.code}>
      {t.persons.map((p, i) => {
        const r = rows[i];
        const text = r === null || r === undefined ? null : (t.tiles[r] ?? '');
        return (
          <li key={p} className={`verb-row ${state(i)}`}>
            <span className="verb-person">{p}</span>
            <button
              type="button"
              className={`verb-slot ${text === null ? 'empty' : ''}`}
              aria-label={`${p}: ${text ?? 'пусто'}`}
              disabled={checked || text === null}
              onClick={() => {
                onClear(i);
              }}
            >
              {text ?? '…'}
            </button>
            {checked && !rightAt(i) && <span className="verb-right">{t.forms[i]}</span>}
            {checked && <Speak text={said(i)} noKey />}
          </li>
        );
      })}
    </ol>
  );
};

/** The tiles to put in the rows, with their key badges; a used one fades out (`.tile.done`). */
const Tiles = ({
  tiles,
  used,
  onPut,
}: {
  tiles: string[];
  used: ReadonlySet<number>;
  onPut: (i: number) => void;
}) => {
  const language = useLanguage();
  return (
    <div className="tiles" lang={language.code}>
      {tiles.map((x, i) => (
        <button
          // Equal forms (e.g. yo / él in the imperfecto) are separate tiles.
          key={i}
          type="button"
          className={`tile es ${used.has(i) ? 'done' : ''}`}
          disabled={used.has(i)}
          onClick={() => {
            onPut(i);
          }}
        >
          <kbd className="key" aria-hidden="true">
            {i + 1}
          </kbd>
          {x}
        </button>
      ))}
    </div>
  );
};
