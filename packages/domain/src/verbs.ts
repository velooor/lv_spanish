/** Irregular verbs: persons, tenses and regularised wrong forms (R6 Verbs). */

export const PERSONS = ['yo', 'tu', 'el', 'nosotros', 'vosotros', 'ellos'] as const;
export type Person = (typeof PERSONS)[number];

/** How each person is shown to the learner. */
export const PERSON_LABELS: Record<Person, string> = {
  yo: 'yo',
  tu: 'tú',
  el: 'él / ella / usted',
  nosotros: 'nosotros',
  vosotros: 'vosotros',
  ellos: 'ellos / ellas / ustedes',
};

export const TENSES = [
  'presente',
  'indefinido',
  'imperfecto',
  'perfecto',
  'futuro',
  'condicional',
] as const;
export type Tense = (typeof TENSES)[number];

export const TENSE_LABELS: Record<Tense, string> = {
  presente: 'Presente',
  indefinido: 'Pretérito indefinido',
  imperfecto: 'Pretérito imperfecto',
  perfecto: 'Pretérito perfecto',
  futuro: 'Futuro simple',
  condicional: 'Condicional',
};

type Group = 'ar' | 'er' | 'ir';
const ENDINGS: Partial<Record<Tense, Record<Group, readonly string[]>>> = {
  presente: {
    ar: ['o', 'as', 'a', 'amos', 'áis', 'an'],
    er: ['o', 'es', 'e', 'emos', 'éis', 'en'],
    ir: ['o', 'es', 'e', 'imos', 'ís', 'en'],
  },
  indefinido: {
    ar: ['é', 'aste', 'ó', 'amos', 'asteis', 'aron'],
    er: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'],
    ir: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'],
  },
  imperfecto: {
    ar: ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'],
    er: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'],
    ir: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'],
  },
};
const FUTURE = ['é', 'ás', 'á', 'emos', 'éis', 'án'];
const CONDITIONAL = ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'];

/**
 * The form a learner would guess if the verb were regular, e.g. tener/yo/presente → "teno".
 * Undefined for compound tenses or an infinitive that isn't -ar/-er/-ir.
 */
export const regularForm = (
  infinitive: string,
  tense: Tense,
  person: number,
): string | undefined => {
  const verb = infinitive.trim().toLowerCase().replace(/se$/, '');
  const group = verb.slice(-2);
  if (group !== 'ar' && group !== 'er' && group !== 'ir') return undefined;
  if (tense === 'futuro') return verb + (FUTURE[person] ?? '');
  if (tense === 'condicional') return verb + (CONDITIONAL[person] ?? '');
  const ending = ENDINGS[tense]?.[group][person];
  return ending === undefined ? undefined : verb.slice(0, -2) + ending;
};
