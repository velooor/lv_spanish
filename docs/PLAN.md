# Development plan

Status legend: `[x]` done and verified · `[~]` in progress · `[ ]` to do. Add `— YYYY-MM-DD note` when ticking an item.
Requirement ids in brackets. Reviews: after each phase (and when a run of autonomous work ends), re-read the requirements against the code and add any gap here as a new item (WORKFLOW §5).

## Phase 0 — Bootstrap (2026-12-14)

- [x] Repo at `~/dev/lv_spanish`, git on `main` — 2026-12-14
- [x] Working setup carried over from lv_banking without the security parts (user's rule, 2026-12-14): CLAUDE tree, `docs/` (WORKFLOW, CODING_STANDARDS, TROUBLESHOOTING, PLAN, REQUIREMENTS, OPEN_QUESTIONS), Claude hooks (remember, merge guard, stop check), lefthook + tracked `.githooks` (pre-push refuses `main`), CI (`check`, `ai-review`), automerge workflow, PR template, AI review rules — 2026-12-14
- [x] npm workspaces, TypeScript strict, ESLint strict-type-checked (zero warnings), Prettier, Vitest with coverage gates (80 % / 90 % domain) — 2026-12-14
- [ ] **User** (Q1): create the GitHub repository and push `main`
- [ ] **User** (Q2): repository secrets `ANTHROPIC_API_KEY` (AI review) and `AUTOMERGE_TOKEN` (automerge), if wanted

## Phase 1 — Requirements (waiting for the user)

- [ ] Write the user's requirements into `REQUIREMENTS.md` (R1…), with the open points in `OPEN_QUESTIONS.md`
- [ ] Choose the stack and hosting from them (an ADR), then plan the phases here
- [ ] Add the app's CI stages (browser tests, app build, deploy) to `ci.yml` and `ci.test.ts`, its build to the Stop hook's `BUILDS`, and the local preview commands to WORKFLOW §9

## Backlog

Nothing yet.
