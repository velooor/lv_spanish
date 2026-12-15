/**
 * The session in progress, kept above the screens so switching to Прогресс or Настройки and back
 * does not break it (user, 2026-12-15; web and Android). One per app: a new topic choice, mode or
 * day starts a new session; "Ещё раз" forgets it.
 */
import type { Session } from '@lvs/domain';
import { createContext, useContext, useState } from 'react';
import type { Mark } from './Runway.tsx';

export interface Run {
  /** Topics, mode and day the session was built for. */
  key: string;
  session: Session;
  index: number;
  /** The exercise already answered (its answers saved), so it is not offered again. */
  answered: number | null;
  score: { right: number; total: number };
  marks: (Mark | undefined)[];
}

export interface Runs {
  get: () => Run | null;
  set: (run: Run | null) => void;
}

export const memoryRuns = (): Runs => {
  let run: Run | null = null;
  return {
    get: () => run,
    set: (r) => {
      run = r;
    },
  };
};

export const RunContext = createContext<Runs | null>(null);

/** The app's runs, or a store of this component's own (nothing kept) without the provider. */
export const useRuns = (): Runs => {
  const [own] = useState(memoryRuns);
  return useContext(RunContext) ?? own;
};

/** Where a kept session resumes: after the exercise already answered, else at it. */
export const resumeAt = (run: Run): number =>
  run.answered === run.index ? run.index + 1 : run.index;
