/** Training (R5, R6): topic chip, mode pills, one exercise at a time, then a summary. */
import { type Answer, type Mode, MODES, type Session } from '@lvs/domain';
import { useCallback, useEffect, useState } from 'react';
import { isGo, useKeys } from '../keys.ts';
import { type Topic, useApi } from '../api.ts';
import { ExerciseView } from '../exercises/ExerciseView.tsx';
import { usePlatform } from '../platform.ts';
import { useToast } from '../toast.tsx';
import { useAsync } from '../useAsync.ts';
import {
  MODE_LABELS,
  readLesson,
  readMode,
  readTopics,
  saveLesson,
  saveMode,
  saveTopics,
} from './prefs.ts';
import { type Mark, Runway } from './Runway.tsx';
import { resumeAt, useRuns } from './run.ts';
import { useOffline } from '../offline/offline.ts';
import { TopicPicker } from './TopicPicker.tsx';
import { useLanguage } from '../instance.ts';

/** Stored topics that still exist; on the very first open, the first topic (R5). */
export const chosenTopics = (stored: number[] | null, topics: Topic[]): number[] => {
  // Until the learner picks, every topic is trained (user, 2026-12-15).
  const alive = (stored ?? []).filter((id) => topics.some((t) => t.id === id));
  return alive.length > 0 ? alive : topics.map((t) => t.id);
};

export const Train = ({ admin = false }: { admin?: boolean }) => {
  const language = useLanguage();
  const api = useApi();
  const platform = usePlatform();
  const { data: topics, error } = useAsync(() => api.topics(), []);
  const [selected, setSelected] = useState<number[] | null>(() => readTopics(platform));
  const [mode, setMode] = useState<Mode>(() => readMode(platform));
  const [picking, setPicking] = useState(false);
  const pickMode = (m: Mode) => {
    setMode(m);
    saveMode(platform, m);
  };
  // Keyboard (R15): [ and ] switch the mode, T opens the topics.
  useKeys((e) => {
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
      const next = MODES[MODES.indexOf(mode) + (e.code === 'BracketRight' ? 1 : -1)];
      if (next) pickMode(next);
    } else if (e.code === 'KeyT' && topics && topics.length > 0) {
      e.preventDefault();
      setPicking(true);
    }
  });

  if (error) return <p className="error">Не удалось загрузить темы: {error}</p>;
  if (!topics) return <p className="muted">Загрузка…</p>;
  if (topics.length === 0)
    return (
      <div className="card done-card">
        <h1 lang={language.code}>{language.phrases.hello}</h1>
        {admin ? (
          <>
            <p>Пока нет ни одной темы. Добавьте первую тему и слова в разделе «Материалы».</p>
            <a className="btn" href="#/admin">
              Открыть материалы
            </a>
          </>
        ) : (
          <p>Пока нет ни одной темы. Их добавляет администратор.</p>
        )}
      </div>
    );
  const ids = chosenTopics(selected, topics);
  const names = topics.filter((t) => ids.includes(t.id)).map((t) => t.title);
  return (
    <>
      <div className="row" style={{ marginBottom: '0.75rem' }}>
        <button
          type="button"
          className="btn ghost small topic-chip"
          onClick={() => {
            setPicking(true);
          }}
        >
          {ids.length === topics.length && topics.length > 1 ? 'Все темы' : names.join(', ')} ▾
          <kbd className="key" aria-hidden="true">
            T
          </kbd>
        </button>
      </div>
      <div className="pills" role="group" aria-label="Режим">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            className="pill"
            aria-pressed={mode === m}
            onClick={() => {
              pickMode(m);
            }}
          >
            {MODE_LABELS[m]}
          </button>
        ))}
      </div>
      <SessionView key={`${ids.join(',')}:${mode}`} topics={ids} mode={mode} />
      <KeysLegend />
      {picking && (
        <TopicPicker
          topics={topics}
          selected={ids}
          onClose={() => {
            setPicking(false);
          }}
          onDone={(next) => {
            setSelected(next);
            saveTopics(platform, next);
            setPicking(false);
          }}
        />
      )}
    </>
  );
};

/** Each round is its own component, so its position and score start fresh on remount. */
const SessionView = ({ topics, mode }: { topics: number[]; mode: Mode }) => {
  const runs = useRuns();
  const [round, setRound] = useState(0);
  return (
    <RoundView
      key={round}
      topics={topics}
      mode={mode}
      onAgain={() => {
        runs.set(null);
        setRound((r) => r + 1);
      }}
    />
  );
};

interface RoundProps {
  topics: number[];
  mode: Mode;
  onAgain: () => void;
}

const RoundView = ({ topics, mode, onAgain }: RoundProps) => {
  const api = useApi();
  const platform = usePlatform();
  const toast = useToast();
  const runs = useRuns();
  const key = `${topics.join(',')}|${mode}|${platform.today()}`;
  // A session left for another screen resumes where it was (user, 2026-12-15).
  const [kept] = useState(() => {
    const run = runs.get();
    return run?.key === key ? run : null;
  });
  // The lesson's number: every 6th is a repeat, the rest bring new material (user, 2026-12-23).
  const [lessonNo] = useState(() => readLesson(platform, mode));
  const { data: session, error } = useAsync<Session>(
    () =>
      kept ? Promise.resolve(kept.session) : api.session(topics, mode, platform.today(), lessonNo),
    [],
  );
  const [index, setIndex] = useState(kept ? resumeAt(kept) : 0);
  const [answered, setAnswered] = useState<number | null>(null);
  const [score, setScore] = useState(kept?.score ?? { right: 0, total: 0 });
  const [marks, setMarks] = useState<(Mark | undefined)[]>(kept?.marks ?? []);
  useEffect(() => {
    if (session) runs.set({ key, session, index, answered, score, marks });
  }, [runs, key, session, index, answered, score, marks]);
  const mark = (i: number, m: Mark, keep = false) => {
    setMarks((all) => {
      if (keep && all[i]) return all;
      const next = [...all];
      next[i] = m;
      return next;
    });
  };

  const onAnswers = useCallback(
    (answers: Answer[]) => {
      setAnswered(index);
      mark(index, answers.every((a) => a.correct) ? 'ok' : 'bad');
      setScore((s) => ({
        right: s.right + answers.filter((a) => a.correct).length,
        total: s.total + answers.length,
      }));
      api.answer(platform.today(), answers).catch((e: unknown) => {
        toast(`Ответ не сохранён: ${e instanceof Error ? e.message : String(e)}`, 'bad');
      });
    },
    [api, platform, toast, index],
  );
  const onNext = useCallback(() => {
    mark(index, 'seen', true);
    setIndex((i) => i + 1);
  }, [index]);

  if (error) return <p className="error">Не удалось собрать занятие: {error}</p>;
  if (!session) return <p className="muted">Собираю занятие…</p>;
  const exercises = session.exercises;
  if (exercises.length === 0)
    return (
      <div className="card done-card">
        <h2>Здесь пока нечего учить</h2>
        <p className="muted">
          Добавьте слова, грамматику или глаголы в эти темы, или выберите другой режим.
        </p>
      </div>
    );
  const current = exercises[index];
  if (!current)
    return (
      <Summary
        score={score}
        onAgain={onAgain}
        onDone={() => {
          saveLesson(platform, mode, lessonNo + 1);
        }}
      />
    );
  return (
    <>
      {index === 0 && (
        <p className="muted">
          {session.lesson === 'repeat'
            ? session.practice
              ? 'Повторение: сначала то, что давно не трогали. На сегодня всё повторено — это дополнительная практика.'
              : 'Повторение: сначала то, что давно не трогали.'
            : 'Новый материал.'}
        </p>
      )}
      <Runway total={exercises.length} index={index} marks={marks} />
      <ExerciseView key={index} exercise={current} onAnswers={onAnswers} onNext={onNext} />
    </>
  );
};

/** The keys of a session, under the exercise (web only: hidden in the Android app). */
const KeysLegend = () => (
  <p className="keys-legend" aria-label="Клавиши">
    <span>
      <kbd>1–4</kbd>ответ
    </span>
    <span>
      <kbd>Enter</kbd>дальше
    </span>
    <span>
      <kbd>⌫</kbd>убрать из таблицы
    </span>
    <span>
      <kbd>Пробел</kbd>перевернуть
    </span>
    <span>
      <kbd>S</kbd>произнести
    </span>
    <span>
      <kbd>[ ]</kbd>режим
    </span>
    <span>
      <kbd>T</kbd>темы
    </span>
    <span>
      <kbd>← →</kbd>разделы
    </span>
  </p>
);

const Summary = ({
  score,
  onAgain,
  onDone,
}: {
  score: { right: number; total: number };
  onAgain: () => void;
  onDone: () => void;
}) => {
  const language = useLanguage();
  // The Android app sends the session's answers at its end (R20).
  const offline = useOffline()?.offline;
  useEffect(() => {
    void offline?.sync();
  }, [offline]);
  // The lesson is done: the next one is the following number.
  useEffect(() => {
    onDone();
  }, [onDone]);
  // Keyboard (R15): Enter starts another session.
  useKeys((e) => {
    if (isGo(e, 'Enter')) {
      e.preventDefault();
      onAgain();
    }
  });
  return (
    <div className="card done-card">
      <h2 lang={language.code}>{language.phrases.wellDone}</h2>
      {score.total > 0 && (
        <>
          <div className="big-number">
            {score.right}
            <span className="of">/{score.total}</span>
          </div>
          <p className="muted">правильных ответов</p>
        </>
      )}
      <button type="button" className="btn" onClick={onAgain}>
        Ещё занятие
        <kbd className="key" aria-hidden="true">
          Enter
        </kbd>
      </button>
    </div>
  );
};
