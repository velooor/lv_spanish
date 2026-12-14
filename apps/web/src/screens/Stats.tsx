/** Progress per topic (R8). */
import type { Counts } from '@lvs/domain';
import { useApi } from '../api.ts';
import { usePlatform } from '../platform.ts';
import { useAsync } from '../useAsync.ts';

const pct = (n: number, total: number) => `${String(total === 0 ? 0 : (n / total) * 100)}%`;

const TopicBar = ({ c }: { c: Counts }) => (
  <>
    <div className="bar" aria-hidden="true">
      <span className="known" style={{ width: pct(c.known, c.total) }} />
      <span className="learning" style={{ width: pct(c.learning, c.total) }} />
    </div>
    <div className="legend">
      <span>знаю {c.known}</span>
      <span>учу {c.learning}</span>
      <span>новые {c.new}</span>
      <span>к повторению {c.due}</span>
      {c.struggling > 0 && <span className="error">трудные {c.struggling}</span>}
    </div>
  </>
);

export const Stats = () => {
  const api = useApi();
  const platform = usePlatform();
  const { data, error } = useAsync(() => api.stats(platform.today()), []);
  if (error) return <p className="error">Не удалось загрузить прогресс: {error}</p>;
  if (!data) return <p className="muted">Загрузка…</p>;
  return (
    <>
      <h1>Прогресс</h1>
      <div className="totals">
        <div className="total">
          <b>{data.today.answers}</b>
          <span className="muted">ответов сегодня</span>
        </div>
        <div className="total">
          <b>{data.accuracy === null ? '—' : `${String(Math.round(data.accuracy * 100))}%`}</b>
          <span className="muted">точность</span>
        </div>
        <div className="total">
          <b>{data.total.known}</b>
          <span className="muted">выучено из {data.total.total}</span>
        </div>
      </div>
      {data.topics.length === 0 && <p className="muted">Пока нет тем.</p>}
      {data.topics.map((t) => (
        <section key={t.id ?? 'none'} className="panel">
          <h3>{t.title}</h3>
          <TopicBar c={t} />
        </section>
      ))}
    </>
  );
};
