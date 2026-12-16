/** One exercise of any type (R6). The parent keys it by position so state resets. */
import type { Answer, Exercise } from '@lvs/domain';
import { Options } from './Options.tsx';
import { LearnCard } from './LearnCard.tsx';
import { MatchRound } from './MatchRound.tsx';
import { VerbTable } from './VerbTable.tsx';
import { Speak } from './Speak.tsx';
import { useLanguage } from '../instance.ts';

interface Props {
  exercise: Exercise;
  onAnswers: (answers: Answer[]) => void;
  onNext: () => void;
}

export const ExerciseView = ({ exercise: e, onAnswers, onNext }: Props) => {
  const language = useLanguage();
  const one = (correct: boolean) => {
    if (e.type !== 'learn' && e.type !== 'match' && e.type !== 'table')
      onAnswers([{ kind: e.kind, itemId: e.itemId, direction: e.direction, correct }]);
  };
  switch (e.type) {
    case 'learn':
      return <LearnCard card={e} onNext={onNext} />;
    case 'match':
      return <MatchRound round={e} onAnswers={onAnswers} onNext={onNext} />;
    case 'table':
      return <VerbTable table={e} onAnswers={onAnswers} onNext={onNext} />;
    case 'choice':
      return (
        <section className="card" aria-label="Выберите перевод">
          <div className="kicker">
            {e.direction === 'es-ru' ? 'Как перевести?' : language.phrases.howDoYouSay}
          </div>
          <div className="word-row">
            <div
              className={`word ${e.direction === 'ru-es' ? 'ru' : ''}`}
              lang={e.direction === 'es-ru' ? language.code : 'ru'}
            >
              {e.prompt}
            </div>
            {e.direction === 'es-ru' && <Speak text={e.prompt} />}
          </div>
          <Options
            options={e.options}
            answer={e.answer}
            onResult={one}
            onNext={onNext}
            lang={e.direction === 'es-ru' ? 'ru' : language.code}
            after={
              <>
                {e.direction === 'ru-es' && <Speak text={e.answer} />}
                {e.note && <p className="note">{e.note}</p>}
              </>
            }
          />
        </section>
      );
    case 'gap':
      return (
        <section className="card" aria-label="Вставьте пропуск">
          <div className="kicker">Вставьте слово</div>
          <p className="sentence" lang={language.code}>
            {e.before}
            <span className="gap">…</span>
            {e.after}
          </p>
          {/* The sentence's translation shows from the start (user, 2026-12-15). */}
          {e.hint && <p className="note gap-translation">{e.hint}</p>}
          <Options
            options={e.options}
            answer={e.answer}
            onResult={one}
            onNext={onNext}
            lang={language.code}
            after={
              <>
                <Speak text={`${e.before}${e.answer}${e.after}`} />
                {e.explanation && <p>{e.explanation}</p>}
              </>
            }
          />
        </section>
      );
    case 'verb':
      return (
        <section className="card" aria-label="Форма глагола">
          <div className="kicker">
            {e.tense} · {e.ru}
          </div>
          <div className="word" lang={language.code}>
            {e.person} <span className="muted">({e.infinitive})</span>
          </div>
          <Options
            options={e.options}
            answer={e.answer}
            onResult={one}
            onNext={onNext}
            lang={language.code}
            after={<Speak text={`${e.person} ${e.answer}`} />}
          />
        </section>
      );
  }
};
