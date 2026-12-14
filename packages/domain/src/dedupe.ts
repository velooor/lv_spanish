/**
 * Duplicates (R2, R4): two items are the same when their key fields match after ignoring letter
 * case and extra spaces. Accents count ("si" and "sí" are different words).
 */
export const normText = (s: string): string =>
  s.normalize('NFC').toLocaleLowerCase('es').replace(/\s+/g, ' ').trim();

/** One string per item, for a Set of what is already in the bank. */
export const dupKey = (...parts: string[]): string => parts.map(normText).join('\u0000');
