/**
 * Keyboard-only use (R15, user 2026-12-14). Keys go by physical position (`code`), so they work in
 * the Russian layout too; nothing fires while typing in a field or with Ctrl, Alt or Cmd.
 */
import { useEffect, useRef } from 'react';

const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement &&
  (t.isContentEditable ||
    t.tagName === 'INPUT' ||
    t.tagName === 'TEXTAREA' ||
    t.tagName === 'SELECT');

/** 1–9 from the top row or the numpad, else null. */
export const digitOf = (e: KeyboardEvent): number | null => {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  return m ? Number(m[1]) : null;
};

/** Enter or Space that no focused control will take itself (focus on the page, not a button). */
export const isGo = (e: KeyboardEvent, key: 'Enter' | ' '): boolean =>
  e.key === key &&
  (e.target === null ||
    e.target === window ||
    e.target === document.body ||
    e.target === document.documentElement);

/** Listens to keys on the window while mounted; the latest handler always runs. */
export const useKeys = (handler: (e: KeyboardEvent) => void): void => {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || typing(e.target)) return;
      // An open dialog (the topic picker) has the keyboard to itself.
      if (document.querySelector('[aria-modal="true"]')) return;
      latest.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);
};
