/** Pronunciation: a 🔊 button and the S key say the Spanish aloud (DESIGN.md § Components). */
import { useContext } from 'react';
import { useKeys } from '../keys.ts';
import { PlatformContext } from '../platform.ts';

/** `noKey`: a button only, for one of several on a card (the card's main one takes S). */
export const Speak = ({ text, noKey = false }: { text: string; noKey?: boolean }) => {
  // Hidden where there is no speech (or no platform, as in exercise-only tests).
  const speak = useContext(PlatformContext)?.speak;
  useKeys((e) => {
    if (e.code === 'KeyS' && speak && !noKey) {
      e.preventDefault();
      speak(text);
    }
  });
  if (!speak) return null;
  return (
    <button
      type="button"
      className="speak"
      aria-label={`Произнести: ${text}`}
      onClick={() => {
        speak(text);
      }}
    >
      <span aria-hidden="true">🔊</span>
      {!noKey && (
        <kbd className="key" aria-hidden="true">
          S
        </kbd>
      )}
    </button>
  );
};
