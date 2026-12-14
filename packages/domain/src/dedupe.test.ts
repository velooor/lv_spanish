import { describe, expect, it } from 'vitest';
import { dupKey, normText } from './dedupe.ts';

describe('duplicates (R2, R4)', () => {
  it('ignores letter case and extra spaces, in Spanish and Russian', () => {
    expect(normText('  El   Libro ')).toBe('el libro');
    expect(dupKey('Hola', 'Привет')).toBe(dupKey('hola ', 'привет'));
    expect(dupKey('el  libro', 'книга')).toBe(dupKey('el libro', 'КНИГА'));
  });

  it('keeps accents and different meanings apart', () => {
    expect(dupKey('si', 'да')).not.toBe(dupKey('sí', 'да'));
    expect(dupKey('el libro', 'книга')).not.toBe(dupKey('el libro', 'учебник'));
  });

  it('treats composed and decomposed accents as the same letter', () => {
    expect(normText('Espan\u0303a')).toBe(normText('España'));
  });
});
