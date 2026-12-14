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
  // Keyboard (R15): the sheet takes focus when it opens, and Esc closes it.
  const sheet = useRef<HTMLDivElement>(null);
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
          if (e.key === 'Escape') onClose();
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
          {topics.map((t) => (
            <li key={t.id}>
              <label className="check grow">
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
        <button
          type="button"
          className="btn wide"
          disabled={ids.size === 0}
          onClick={() => {
            onDone(topics.filter((t) => ids.has(t.id)).map((t) => t.id));
          }}
        >
          Готово
        </button>
      </div>
    </div>
  );
};
