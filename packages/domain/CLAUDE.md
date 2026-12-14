# packages/domain — the pure learning rules

> **CLAUDE tree** · parent: [root](../../CLAUDE.md) · children: none · spec: [ARCHITECTURE.md](../../docs/ARCHITECTURE.md), [REQUIREMENTS.md](../../docs/REQUIREMENTS.md)

## What is here

| File         | Holds                                                                         |
| ------------ | ----------------------------------------------------------------------------- |
| `schemas.ts` | zod schemas for imports (R2) and API bodies; `jsonSchemaFor(kind)` (R3)       |
| `prompts.ts` | Default AI prompts per kind (seeded into D1 once, then edited by the learner) |
| `dates.ts`   | `YYYY-MM-DD` arithmetic without `Date`                                        |
| `srs.ts`     | Spaced repetition: `review`, `isDue`, `priority` (R7)                         |
| `verbs.ts`   | Persons, tenses, regularised wrong forms                                      |
| `session.ts` | Exercise types and `buildSession` for every mode (R5, R6)                     |
| `stats.ts`   | Per-topic counts (R8)                                                         |
| `random.ts`  | Seeded shuffle and pick (the random function is passed in)                    |

## Rules

- No I/O, no clock, no `Date`, no `fetch`, no `console` (ESLint enforces). "today" (`YYYY-MM-DD`) and `rng` are parameters.
- Coverage ≥ 90 % (vitest thresholds). Every rule change updates `docs/ARCHITECTURE.md` in the same commit.

## Checks

```sh
npx vitest run packages/domain
```

## When this folder changes, also update

- `docs/ARCHITECTURE.md` (§ Spaced repetition, § Sessions) and `docs/API.md` if a request shape changed.
