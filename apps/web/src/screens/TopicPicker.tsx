/** Bottom sheet to choose one, several or all topics (R5). Twin: `.sheet`. */
import { useEffect, useRef, useState } from 'react';
import type { Topic } from '../api.ts';

interface Props {
  topics: Topic[];
  selected: number[];
  onDone: (ids: number[]) => void;
  onClose: () => void;
}

export const TopicPicker = ({ topics, selected, onDone, onClose }: Props) => {
  const [ids, setIds] = useState(new Set(selected));
  const toggle = (id: number) => {
    const next = new Set(ids);
    if (!next.delete(id)) next.add(id);
    setIds(next);
  };
  const done = () => {
    onDone(topics.filter((t) => ids.has(t.id)).map((t) => t.id));
  };
  // Keyboard (R15): the sheet takes focus when it opens.
  const sheet = useRef<HTMLDivElement>(null);
  // Digits only while every topic has one (1–9); a longer list has no numbers at all (user, 2026-12-15).
  const numbered = topics.length <= 9;
  useEffect(() => {
    sheet.current?.focus();
  }, []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheet}
        tabIndex={-1}
        className="sheet"
        onKeyDown={(e) => {
          // Keyboard (R15): digits toggle topics (up to 9 topics), A all or none, Enter done, Esc close.
          const d = numbered ? /^(?:Digit|Numpad)([1-9])$/.exec(e.code) : null;
          const t = d ? topics[Number(d[1]) - 1] : undefined;
          if (e.key === 'Escape') onClose();
          else if (t) toggle(t.id);
          else if (e.code === 'KeyA')
            setIds(ids.size === topics.length ? new Set() : new Set(topics.map((x) => x.id)));
          else if (e.key === 'Enter' && ids.size > 0) {
            e.preventDefault();
            done();
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Темы"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <h2>Что учим?</h2>
        <div className="row">
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              setIds(new Set(topics.map((t) => t.id)));
            }}
          >
            Все темы
            <kbd className="key" aria-hidden="true">
              A
            </kbd>
          </button>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              setIds(new Set());
            }}
          >
            Снять все
          </button>
        </div>
        <ul className="list">
          {topics.map((t, i) => (
            <li key={t.id}>
              <label className="check grow">
                {numbered && (
                  <kbd className="key" aria-hidden="true">
                    {i + 1}
                  </kbd>
                )}
                <input
                  type="checkbox"
                  checked={ids.has(t.id)}
                  onChange={() => {
                    toggle(t.id);
                  }}
                />
                <span className="grow">{t.title}</span>
                <span className="muted">{t.words + t.grammar + t.verbs}</span>
              </label>
            </li>
          ))}
        </ul>
        <button type="button" className="btn wide" disabled={ids.size === 0} onClick={done}>
          Готово
          <kbd className="key" aria-hidden="true">
            Enter
          </kbd>
        </button>
      </div>
    </div>
  );
};
