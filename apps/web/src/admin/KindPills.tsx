import { type Kind, KINDS } from '@lvs/domain';

export const KIND_LABELS: Record<Kind, string> = {
  words: 'Слова',
  grammar: 'Грамматика',
  verbs: 'Глаголы',
};

export const KindPills = ({
  kind,
  onChange,
  label,
}: {
  kind: Kind;
  onChange: (k: Kind) => void;
  label: string;
}) => (
  <div className="pills" role="group" aria-label={label}>
    {KINDS.map((k) => (
      <button
        key={k}
        type="button"
        className="pill"
        aria-pressed={kind === k}
        onClick={() => {
          onChange(k);
        }}
      >
        {KIND_LABELS[k]}
      </button>
    ))}
  </div>
);
