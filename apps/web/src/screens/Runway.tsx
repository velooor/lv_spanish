/** The session runway (DESIGN.md): one mark per exercise; done ones lit, a glowing line at the current one. */
import type { CSSProperties } from 'react';

export type Mark = 'ok' | 'bad' | 'seen';

interface Props {
  total: number;
  index: number;
  marks: readonly (Mark | undefined)[];
}

export const Runway = ({ total, index, marks }: Props) => (
  <div className="runway-wrap">
    <div
      className="runway"
      role="progressbar"
      aria-label="Занятие"
      aria-valuemin={0}
      aria-valuenow={index}
      aria-valuemax={total}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`mark ${i === index ? 'now' : (marks[i] ?? '')}`}
          style={{ '--i': i } as CSSProperties}
        />
      ))}
    </div>
    <span className="runway-count" aria-hidden="true">
      {Math.min(index + 1, total)}/{total}
    </span>
  </div>
);
