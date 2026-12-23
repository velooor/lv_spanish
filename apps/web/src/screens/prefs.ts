/** Training choices remembered on the device (R5). */
import { type Mode, MODES } from '@lvs/domain';
import type { Platform } from '../platform.ts';

const TOPICS = 'lvs.topics';
const MODE = 'lvs.mode';
const LESSON = 'lvs.lesson.';

export const readTopics = (p: Platform): number[] | null => {
  try {
    const v: unknown = JSON.parse(p.store.get(TOPICS) ?? 'null');
    return Array.isArray(v) && v.every((x) => typeof x === 'number') ? v : null;
  } catch {
    return null;
  }
};
export const saveTopics = (p: Platform, ids: number[]) => {
  p.store.set(TOPICS, JSON.stringify(ids));
};
export const readMode = (p: Platform): Mode => {
  const m = p.store.get(MODE);
  return MODES.find((x) => x === m) ?? 'mixed';
};
export const saveMode = (p: Platform, m: Mode) => {
  p.store.set(MODE, m);
};

/** The number of the lesson to build next in a mode, from 1; every 6th is a repeat (user, 2026-12-23). */
export const readLesson = (p: Platform, m: Mode): number => {
  const n = Number(p.store.get(LESSON + m));
  return Number.isInteger(n) && n >= 1 ? n : 1;
};
export const saveLesson = (p: Platform, m: Mode, n: number) => {
  p.store.set(LESSON + m, String(n));
};

export const MODE_LABELS: Record<Mode, string> = {
  mixed: 'Микс',
  learn: 'Карточки',
  test: 'Тест',
  match: 'Пары',
  grammar: 'Грамматика',
  verbs: 'Глаголы',
};
