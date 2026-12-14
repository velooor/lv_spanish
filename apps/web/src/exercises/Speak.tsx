/** Pronunciation: a 🔊 button and the S key say the Spanish aloud (DESIGN.md § Components). */
import { useContext } from 'react';
import { useKeys } from '../keys.ts';
import { PlatformContext } from '../platform.ts';

export const Speak = ({ text }: { text: string }) => {
  // Hidden where there is no speech (or no platform, as in exercise-only tests).
  const speak = useContext(PlatformContext)?.speak;
  useKeys((e) => {
    if (e.code === 'KeyS' && speak) {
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
      <kbd className="key" aria-hidden="true">
        S
      </kbd>
    </button>
  );
};
