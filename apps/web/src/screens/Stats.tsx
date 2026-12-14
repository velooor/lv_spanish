/** Progress (R8): one glowing hero number (words known), then a quiet list per topic. */
import type { Counts } from '@lvs/domain';
import { useApi } from '../api.ts';
import { usePlatform } from '../platform.ts';
import { useAsync } from '../useAsync.ts';
import { useCountUp } from '../useCountUp.ts';

const pct = (n: number, total: number) => `${String(total === 0 ? 0 : (n / total) * 100)}%`;

const TopicBar = ({ c }: { c: Counts }) => (
  <>
    <div className="bar" aria-hidden="true">
      <span className="known" style={{ width: pct(c.known, c.total) }} />
      <span className="learning" style={{ width: pct(c.learning, c.total) }} />
    </div>
    <div className="legend">
      <span className="good">знаю {c.known}</span>
      <span className="warn">учу {c.learning}</span>
      <span>новые {c.new}</span>
      <span>к повторению {c.due}</span>
      {c.struggling > 0 && <span className="error">трудные {c.struggling}</span>}
    </div>
  </>
);

interface HeroProps {
  known: number;
  learning: number;
  total: number;
  due: number;
}

const Hero = ({ known, learning, total, due }: HeroProps) => {
  const shown = useCountUp(known);
  return (
    <section className="hero" aria-label="Выучено">
      <div className="hero-number" aria-hidden="true">
        {shown}
      </div>
      <span className="sr-only">{known}</span>
      <div className="hero-label">выучено из {total}</div>
      {learning > 0 && (
        <div className="hero-learning">
          <b>{learning}</b> в процессе. Выученным слово становится после верных ответов в четыре
          разных дня: сегодня, потом через 1 день, ещё через 2 и ещё через 4 — примерно за неделю, в
          обе стороны. Повторы в тот же день его не ускоряют.
        </div>
      )}
      {due > 0 && <div className="hero-due">{due} к повторению сегодня</div>}
    </section>
  );
};

export const Stats = () => {
  const api = useApi();
  const platform = usePlatform();
  const { data, error } = useAsync(() => api.stats(platform.today()), []);
  if (error) return <p className="error">Не удалось загрузить прогресс: {error}</p>;
  if (!data) return <p className="muted">Загрузка…</p>;
  return (
    <>
      <h1>Прогресс</h1>
      <Hero
        known={data.total.known}
        learning={data.total.learning}
        total={data.total.total}
        due={data.total.due}
      />
      <dl className="facts">
        <div>
          <dt>ответов сегодня</dt>
          <dd>{data.today.answers}</dd>
        </div>
        <div>
          <dt>точность</dt>
          <dd>{data.accuracy === null ? '—' : `${String(Math.round(data.accuracy * 100))}%`}</dd>
        </div>
      </dl>
      {data.topics.length === 0 && <p className="muted">Пока нет тем.</p>}
      <ul className="topic-stats">
        {data.topics.map((t) => (
          <li key={t.id ?? 'none'}>
            <h3>{t.title}</h3>
            <TopicBar c={t} />
          </li>
        ))}
      </ul>
    </>
  );
};
