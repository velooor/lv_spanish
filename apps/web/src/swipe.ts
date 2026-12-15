/**
 * Swiping sideways moves between screens in the Android app (user, 2026-12-15; REQUIREMENTS
 * § Deviations): left goes to the next screen in the nav's order, right to the previous one.
 */
import { useEffect, useRef } from 'react';

export interface Touch {
  x: number;
  y: number;
  t: number;
}

/** A quick, mostly horizontal swipe gives a step (+1 next, -1 previous); anything else 0. */
export const swipeStep = (from: Touch, to: Touch): -1 | 0 | 1 => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy) || to.t - from.t > 700) return 0;
  return dx < 0 ? 1 : -1;
};

/** Touches that belong to something else: typing, and anything that scrolls sideways itself. */
export const ownsSwipe = (target: EventTarget | null): boolean => {
  for (let el = target instanceof Element ? target : null; el; el = el.parentElement) {
    if (el.matches('input, textarea, select, [role="dialog"]')) return true;
    const overflow = getComputedStyle(el).overflowX;
    if ((overflow === 'auto' || overflow === 'scroll') && el.scrollWidth > el.clientWidth)
      return true;
  }
  return false;
};

export const useSwipe = (enabled: boolean, onStep: (step: -1 | 1) => void) => {
  const step = useRef(onStep);
  step.current = onStep;
  useEffect(() => {
    if (!enabled) return;
    let from: Touch | null = null;
    const start = (e: TouchEvent) => {
      const p = e.touches[0];
      from =
        e.touches.length === 1 && p && !ownsSwipe(e.target)
          ? { x: p.clientX, y: p.clientY, t: e.timeStamp }
          : null;
    };
    const end = (e: TouchEvent) => {
      const p = e.changedTouches[0];
      if (!from || !p) return;
      const s = swipeStep(from, { x: p.clientX, y: p.clientY, t: e.timeStamp });
      from = null;
      if (s !== 0) step.current(s);
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchend', end, { passive: true });
    return () => {
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchend', end);
    };
  }, [enabled]);
};
