# lv_spanish

> **CLAUDE tree** · root · children: [docs](docs/CLAUDE.md), [repo tools](tools/repo/CLAUDE.md), [domain](packages/domain/CLAUDE.md), [api](apps/api/CLAUDE.md), [web](apps/web/CLAUDE.md) · spec: [docs/](docs/CLAUDE.md)

A personal app for learning Spanish (A1, Spanish ↔ Russian), and from the same code its Polish twin "Krok po kroku" (R18, ADR 0003): an admin page loads topics, words, grammar and irregular verbs from AI-made JSON; the trainer teaches them with spaced repetition. Web + Android (Capacitor) over one Cloudflare Worker + D1 (`docs/REQUIREMENTS.md`, `docs/ARCHITECTURE.md`). The working setup (rules, hooks, CI) was carried over from lv_banking on 2026-12-14, **without the security parts**: this is a learning app, so there is no data guard, auth or privacy machinery (user's rule, 2026-12-14).

## Start every task here

0. **Read the docs before anything else:** `docs/CLAUDE.md` (the index), then the docs for your area.
1. Read `docs/PLAN.md` and find the item. If it isn't there, add it first. Big changes need a plan first: `docs/WORKFLOW.md` §5.
2. Read the requirement in `docs/REQUIREMENTS.md` and the doc for the area (index: `docs/CLAUDE.md`).
3. Find the twin: copy the closest existing element, and grep its classes so the new one joins every rule.
4. When finished, tick the item in `docs/PLAN.md` with a dated note, **in the same commit** as the work.
5. If you're blocked on the user, write it in `docs/OPEN_QUESTIONS.md` and continue with other work.

## How we work (details: `docs/WORKFLOW.md`, user's rules carried from lv_banking)

- **The user's direct decisions beat the imported principles.** Conflicts and their resolutions are in `docs/WORKFLOW.md` § Precedence.
- **The docs are the only memory.** Every code change updates the matching doc in the same session. Grep for old wording so nothing contradicts. One place per fact. Dates are absolute.
- **Problems: look before you solve.** On any error or odd behaviour, first search `docs/TROUBLESHOOTING.md`. After solving something non-obvious, add an entry (symptom → cause → fix → date).
- **"Remember" / "from now on" / "never again"** means saving it in the project: the right `CLAUDE.md` (how to work), the matching `docs/` file (how the app behaves), or a hook (must happen automatically). Say in one line where it was saved.
- **Removed on request stays removed:** record it with the date.
- **CLAUDE tree:** every code folder has a `CLAUDE.md`. Line 3 links its parent, and the parent links back. Local files say only what's true there and point to `docs/`.
- **Before "done":** run fast checks while working. Run the full checks once, in the background (`tools/repo/heavy_checks.sh`). Look at a screenshot after visible changes, rebuild after code changes, then answer briefly: what changed, how it was checked, what wasn't done.
- **Push without asking:** push each ready change to its pull request (check it is still open first). The user merges. **Several PRs may be open; each new PR's branch starts from the previous PR's branch, so merging them in order never conflicts; every PR's base is `main`** (user's rule, 2026-12-15; the merge guard blocks other bases).
- **Deploying:** CI deploys to production and releases the APK on every merge to `main` (user's rule, 2026-12-14). Claude never deploys by hand; finished work is shown on the local preview <http://localhost:8788> (`docs/WORKFLOW.md` §9).
- **Watch CI in the background, without tokens:** after every push run `node tools/repo/src/ci.ts --wait` with `run_in_background` and carry on; never poll or sleep-loop. It reports when the run ends; fix any red job and push again. **Always in the background, never a foreground wait; when its completion notice arrives, report the result job by job, without being asked** (user's rule, 2026-12-14).
- **Batch:** when several points are listed, do them all and answer point by point.
- **Both apps by default:** every request is for both apps (Español en marcha and Krok po kroku: web, Worker, D1, APK) unless the user names one (user's rule, 2026-12-15). That includes data fixed by hand in production (both D1s). Details: `docs/WORKFLOW.md` §5.

## Enforced automatically

- `UserPromptSubmit` hook `.claude/hooks/remember.ts`: the "remember" reminder.
- `PostToolUse` hook `.claude/hooks/push-preview.ts`: after every `git push`, rebuilds the web app and keeps the local preview on <http://localhost:8788> up, and builds + syncs the Android project (`apps/web/android`, ready to Run in Android Studio); tell the user both (user's rules, 2026-12-14).
- `PreToolUse` hook `.claude/hooks/merge-guard.ts`: blocks Claude from labelling `automerge` or merging, even on request (only the user does), and from opening a PR whose base is not `main`.
- `Stop` hook `.claude/hooks/stop-check.ts`, when code changed:
  - runs the tests;
  - requires docs and tests to have changed too;
  - checks size limits (this file ≤ 120 lines);
  - asks for the other app's twin when only one app's file changed (`TWINS`: icons, backgrounds, Android icons);
  - stages new files (`.gitignore` decides what stays local);
  - rebuilds the web build and keeps the local preview on <http://localhost:8788> running (prints the URL).
- Git: lefthook pre-commit (format, lint) and pre-push (refuses pushes to `main`, then typecheck and tests).
- `tools/repo/src/claudeTree.test.ts` (the CLAUDE tree), `ci.test.ts` (pipeline shape) and `instances.test.ts` (no one-app values in shared code; every app has its icon, Worker, D1, flavor and CI row). ESLint with zero warnings, strict TypeScript, coverage gates.

## Repo map

| Path              | What                                                         | May import        |
| ----------------- | ------------------------------------------------------------ | ----------------- |
| `tools/repo`      | Repo tooling: hooks logic, CI watcher, AI review, tree check | node built-ins    |
| `docs/`           | Plan, requirements, workflow, troubleshooting, standards     | —                 |
| `packages/domain` | Pure learning rules: schemas, spaced repetition, sessions    | zod only          |
| `apps/api`        | Cloudflare Worker (Hono) + D1; serves the web build too      | `packages/domain` |
| `apps/web`        | React UI for web and Android (Capacitor project inside)      | `packages/domain` |

## Commands (npm workspaces, Node 22)

```sh
npm install                         # all workspaces (+ git hooks: core.hooksPath=.githooks)
npm test                            # vitest, all projects
npm run check                       # format + lint + typecheck + tests with coverage gates (what CI runs)
npm run build                       # every workspace that has a build
npx vitest run <file>               # one test file (fast check while working)
node tools/repo/src/ci.ts --wait    # watch the pipeline of HEAD (after a push)
bash tools/repo/heavy_checks.sh <dir outside repo> [delay]   # background full checks
```

## Non-negotiables (full list: `docs/CODING_STANDARDS.md`)

- **Tests come with the code.** A bug fix brings a test that fails without it. No network in tests. Coverage ≥ 80 % overall (≥ 90 % for a domain package), never lowered.
- **A pure core:** learning rules (scheduling, scoring, progress) live in pure functions with "today" passed in, so they are testable.
- **Validate at the edges** (input, stored data, external feeds). Never use `any`.
- **Git:** Conventional Commits on feature branches. Never `--no-verify` or `git add -f`. `main` changes only through pull requests; the user merges or labels `automerge`, Claude never does. **PR title** is a plain sentence of what changes for the user (no `feat:` prefix); the body fills every section of `.github/pull_request_template.md`. `docs/WORKFLOW.md` §9.
- KISS and SOLID: few dependencies; inject side effects; CLIs are `main(argv, deps)`; atomic writes (`CODING_STANDARDS.md` §8–10).
- **No security work** (user's rule, 2026-12-14): don't add auth, allowlists, data guards or privacy checks unless the user asks. The user asked for Google sign-in with per-user progress (R17, 2026-12-15); nothing beyond it.
