/**
 * The language being learned (ADR 0003): one app per language, from one code base. Everything that
 * differs between Spanish and Polish in the learning rules lives here; the UI language is Russian
 * in both. Data fields keep their historical names (`es`, `es-ru`): they mean "the learned language".
 */
import {
  PERSON_LABELS,
  PERSONS,
  regularForm as spanishRegularForm,
  TENSE_LABELS,
  type Tense,
  TENSES,
} from './verbs.ts';

export type LanguageCode = 'es' | 'pl';

export interface Language {
  code: LanguageCode;
  /** English name, used in the AI prompts and JSON Schemas. */
  name: 'Spanish' | 'Polish';
  /** For speech (R16). */
  locale: string;
  /** The six verb persons: keys in the import JSON, in the stored order. */
  persons: readonly string[];
  personLabels: Readonly<Record<string, string>>;
  tenses: readonly [string, ...string[]];
  tenseLabels: Readonly<Record<string, string>>;
  /** The form a learner would guess if the verb were regular (a distractor), when there is one. */
  regularForm: (infinitive: string, tense: string, person: number) => string | undefined;
  /** Articles stripped when linking a word to its verb ("el libro" → "libro"). */
  articles: readonly string[];
  /** Short phrases in the learned language on the screens. */
  phrases: { hello: string; wellDone: string; welcome: string; howDoYouSay: string };
}

const isTense = (t: string): t is Tense => (TENSES as readonly string[]).includes(t);

export const SPANISH: Language = {
  code: 'es',
  name: 'Spanish',
  locale: 'es-ES',
  persons: PERSONS,
  personLabels: PERSON_LABELS,
  tenses: TENSES,
  tenseLabels: TENSE_LABELS,
  regularForm: (infinitive, tense, person) =>
    isTense(tense) ? spanishRegularForm(infinitive, tense, person) : undefined,
  articles: ['el/la', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'],
  phrases: {
    hello: '¡Hola!',
    wellDone: '¡Muy bien!',
    welcome: '¡Bienvenido!',
    howDoYouSay: '¿Cómo se dice?',
  },
};

/** Polish (user, 2026-12-15): no articles; the past tense is given in the masculine forms. */
export const POLISH: Language = {
  code: 'pl',
  name: 'Polish',
  locale: 'pl-PL',
  persons: ['ja', 'ty', 'on', 'my', 'wy', 'oni'],
  personLabels: {
    ja: 'ja',
    ty: 'ty',
    on: 'on / ona / ono',
    my: 'my',
    wy: 'wy',
    oni: 'oni / one',
  },
  tenses: ['terazniejszy', 'przeszly', 'przyszly'],
  tenseLabels: {
    terazniejszy: 'Czas teraźniejszy',
    przeszly: 'Czas przeszły',
    przyszly: 'Czas przyszły',
  },
  // Polish conjugation classes are too varied for a reliable "regular" guess.
  regularForm: () => undefined,
  articles: [],
  phrases: {
    hello: 'Cześć!',
    wellDone: 'Świetnie!',
    welcome: 'Witaj!',
    howDoYouSay: 'Jak to powiedzieć?',
  },
};

export const LANGUAGES: Readonly<Record<LanguageCode, Language>> = { es: SPANISH, pl: POLISH };

/** The language of a code from configuration; Spanish when none is given. */
export const languageFor = (code: string | undefined): Language => {
  if (code === undefined || code === '') return SPANISH;
  if (code === 'es' || code === 'pl') return LANGUAGES[code];
  throw new Error(`Unknown language "${code}"`);
};
