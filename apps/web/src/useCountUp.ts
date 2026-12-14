/** A number that counts up to its value once (DESIGN.md § Motion); instant under reduced motion. */
import { useEffect, useState } from 'react';

const still = (): boolean =>
  typeof window.matchMedia !== 'function' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const useCountUp = (target: number, ms = 700): number => {
  const [shown, setShown] = useState(() => (still() ? target : 0));
  useEffect(() => {
    if (still()) {
      setShown(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setShown(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target, ms]);
  return shown;
};
