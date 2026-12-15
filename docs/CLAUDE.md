# docs/ — the spec and the project's memory

> **CLAUDE tree** · parent: [root](../CLAUDE.md) · children: none · spec: this folder

## What is here (one file per topic; read the one for your area first)

| File                  | Holds                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PLAN.md`             | **Single source of progress**: phases, ticked items with dates, backlog                                                                                |
| `REQUIREMENTS.md`     | R0–R17 with stable ids, plus deliberate deviations                                                                                                     |
| `ARCHITECTURE.md`     | Components, data flow, D1 tables, spaced repetition and session rules                                                                                  |
| `API.md`              | Every endpoint of the Worker                                                                                                                           |
| `DESIGN.md`           | The current design: tokens, screens, components (twins), motion, icon                                                                                  |
| `OPEN_QUESTIONS.md`   | Decisions or actions waiting for the user (Q1…), and the resolved ones                                                                                 |
| `WORKFLOW.md`         | How work is done: precedence, docs as memory, remember, CLAUDE tree, before "done", git, push, CI, hooks                                               |
| `TROUBLESHOOTING.md`  | Problems already solved (symptom → cause → fix). Search it before solving anything                                                                     |
| `CODING_STANDARDS.md` | Engineering rules (pure core, tests, KISS/SOLID, CLIs, reliability)                                                                                    |
| `adr/NNNN-*.md`       | One per significant decision: [0001](adr/0001-setup-from-lv-banking.md), [0002](adr/0002-stack-cloudflare-capacitor.md), [0003](adr/0003-instances.md) |

Every doc here is linked from at least one other doc (this table counts; checked by `tools/repo/src/claudeTree.test.ts`, user's rule 2026-12-14).

## Rules

- `PLAN.md`: tick `[x]` when an item is done and verified, add `— YYYY-MM-DD note`, and add new items where they belong (no separate TODO lists). Change it in the same commit as the work.
- `REQUIREMENTS.md`: ids (R1…) are stable; never renumber. Deliberate differences go under "Deviations". Keep it ≤ 25 KB (Stop hook).
- `TROUBLESHOOTING.md`: add an entry after every non-obvious fix, newest first within its area.
- An ADR is superseded, not deleted. `CODING_STANDARDS.md` changes need a one-line rationale.
- One place per fact: other files link here instead of copying. Dates are absolute.

## Checks

```sh
npx vitest run tools/repo/src/claudeTree.test.ts   # tree links and size limits
grep -rn "<old wording>" docs */*/CLAUDE.md CLAUDE.md   # no contradictions after a change
```

## When this folder changes, also update

- The root `CLAUDE.md` if a doc is added or renamed, or a rule summarised there changes.
