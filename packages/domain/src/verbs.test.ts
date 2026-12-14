import { describe, expect, it } from 'vitest';
import { regularForm } from './verbs.ts';

describe('regularForm', () => {
  it('builds the regular guess per group and tense', () => {
    expect(regularForm('tener', 'presente', 0)).toBe('teno');
    expect(regularForm('ir', 'presente', 3)).toBe('imos');
    expect(regularForm('estar', 'indefinido', 0)).toBe('esté');
    expect(regularForm('hacer', 'imperfecto', 3)).toBe('hacíamos');
    expect(regularForm('poner', 'futuro', 0)).toBe('poneré');
    expect(regularForm('decir', 'condicional', 5)).toBe('decirían');
    expect(regularForm('Llamarse', 'presente', 2)).toBe('llama');
  });

  it('has no guess for compound tenses or odd infinitives', () => {
    expect(regularForm('tener', 'perfecto', 0)).toBeUndefined();
    expect(regularForm('xyz', 'presente', 0)).toBeUndefined();
  });
});
