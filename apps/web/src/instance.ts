/** The running app's instance and its language (ADR 0003), given through context. */
import { type Language, languageFor } from '@lvs/domain';
import { createContext, useContext } from 'react';
import { type Instance, INSTANCES } from './instances.ts';

export const InstanceContext = createContext<Instance>(INSTANCES.spanish);

export const useInstance = (): Instance => useContext(InstanceContext);

/** The language being learned: `lang` attributes, phrases, persons, speech. */
export const useLanguage = (): Language => languageFor(useInstance().language);
