# packages/domain — the pure learning rules

> **CLAUDE tree** · parent: [root](../../CLAUDE.md) · children: none · spec: [ARCHITECTURE.md](../../docs/ARCHITECTURE.md), [REQUIREMENTS.md](../../docs/REQUIREMENTS.md)

## What is here

| File          | Holds                                                                         |
| ------------- | ----------------------------------------------------------------------------- |
| `schemas.ts`  | zod schemas for the one import file (R2) and API bodies; `jsonSchemaFor` (R3) |
| `prompts.ts`  | The default AI prompt per language with its example; earlier defaults         |
| `dates.ts`    | `YYYY-MM-DD` arithmetic without `Date`                                        |
| `srs.ts`      | Spaced repetition: `review`, `isDue`, `priority` (R7)                         |
| `verbs.ts`    | Spanish persons, tenses, regularised wrong forms                              |
| `language.ts` | The learned language (Spanish, Polish): persons, tenses, phrases (R18)        |
| `session.ts`  | Exercise types (incl. verb tables) and `buildSession` for every mode (R5, R6) |
| `stats.ts`    | Per-topic counts (R8)                                                         |
| `random.ts`   | Seeded shuffle and pick (the random function is passed in)                    |

## Rules

- No I/O, no clock, no `Date`, no `fetch`, no `console` (ESLint enforces). "today" (`YYYY-MM-DD`) and `rng` are parameters.
- Coverage ≥ 90 % (vitest thresholds). Every rule change updates `docs/ARCHITECTURE.md` in the same commit.

## Checks

```sh
npx vitest run packages/domain
```

## When this folder changes, also update

- `docs/ARCHITECTURE.md` (§ Spaced repetition, § Sessions) and `docs/API.md` if a request shape changed.
