# Coding standards

They are short on purpose. Each rule has a reason; if a rule gets in the way, change it here with a rationale rather than ignoring it. Carried over from lv_banking on 2026-12-14, without its money, sheet-traceability and security sections.

## 1. A pure core

Learning rules (what to review next, scoring, streaks, progress) live in pure functions: no network, storage, clock or logging. "Today" is a parameter. Once a `packages/domain` exists, ESLint enforces it (`eslint.config.js`).
_Why:_ the rules are the product. Pure code is easy to test and reusable by every client.

## 2. Traceability to the requirements

Every core function's doc comment names the requirement it implements, e.g. `R3 · spaced repetition`. Deliberate deviations are listed in `REQUIREMENTS.md`.

## 3. Validate at the edges, trust inside

Input, stored data and external feeds are checked once where they enter (zod or equivalent). Code inside works with typed values. TypeScript runs in strict mode with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. No `any`, and no `as` casts on external data. Discriminated unions instead of boolean flags plus optional fields.

## 4. Tests

- Coverage floor (enforced by `npm run coverage` in CI and `npm run check`): **≥ 80 % overall** (lines, branches, functions, statements), **≥ 90 % for `packages/domain`**.
- Core rules: test-first, each rule with a unit test.
- Code, tests and docs change together: a PR that changes behaviour also updates its tests, `REQUIREMENTS.md` (if the rule changed) and `PLAN.md`.
- Tests describe behaviour (`'a word answered wrong comes back tomorrow'`), not implementation.
- **New code comes with tests in the same change.** A bug fix comes with a test that fails without the fix: plant the bug, watch the test fail, restore the fix.
- **Tests sit next to the code** (`x.ts` → `x.test.ts`; shared helpers in `testing/` or `test/`).
- **No network in tests.** Fakes stand in for external services and behave like the real thing at its boundary.
- **Each test gets its own sandbox**; nothing writes into the repo.
- **Coverage gates never go down.** Raise a threshold when coverage rises; never lower one to make a change pass.
- **Timing and animation checks** measure the animation's own time, never a wall-clock sleep. Fake timers are used for dates.

## 5. Small, focused, readable

One concept per file and functions of about 40 lines or fewer (ESLint warns at 60, and the commit hook allows no warnings). React components in `.tsx` may reach 100 lines: one JSX element with its attributes spans many short lines, so the same logic reads longer (2026-12-14). Names describe intent. Comments explain _why_; the code says _what_. No dead code or commented-out blocks; git keeps history.

## 6. Git workflow

- Conventional Commits (`feat(web): …`, `fix(domain): …`, `docs: …`, `chore: …`).
- Small branches and PRs; `main` changes only through pull requests, and CI must pass.
- `docs/PLAN.md` is updated in the same commit as the work it tracks.
- Never `--no-verify`, never `git add -f` (push rules: `WORKFLOW.md` §9).

## 7. Tooling & dependencies

npm workspaces with a committed lockfile. Add a dependency only when it removes real complexity, and prefer the platform (`Intl`, `fetch`, Web APIs). Run `npm run check` before pushing (the pre-push hook runs typecheck and tests). Use an ADR (`docs/adr/NNNN-*.md`) for each significant decision.

## 8. KISS and SOLID (user's portable principles, 2026-12-11)

- **KISS:** the fewest dependencies possible (platform built-ins first), no build tools that aren't needed, and functions instead of classes where a function will do. Repo tools run as TypeScript straight on Node 22, with no build step.
- **One module, one responsibility.** New sources, checks or screens are added as a registry entry (a route table, a `FIELDS` list, `BUILDS`), not by editing the loop that runs them.
- **Side effects are injected** (network client, file access, clock, logger, process runner) as parameters with real defaults, so the logic can be tested without them: `main(argv, deps)`.
- **DRY:** a rule or constant lives in one place. An unavoidable duplicate is marked as one in both places.

## 9. CLIs, files and paths

- **CLI shape:** every CLI exports `main(argv, deps)`, which returns an exit code, and runs only when executed directly (`import.meta.url === pathToFileURL(process.argv[1]).href`). Tests call `main` and never spawn the real CLI on real folders.
- **Paths are resolved from the module's own location** (`import.meta.dirname`), never from the caller's working directory. Nothing is written outside the repo except to the OS temp folder.
- **Atomic writes:** write a temp file, then rename it. A file that isn't valid is never overwritten, and status writes never throw.

## 10. Reliability

- **Classify errors** (transient, connection, changed, permanent). Retry only the retryable ones, with exponential backoff and jitter.
- **Every external call has a time limit** (10 s by default).
- **A job always ends with a final status,** even on errors. Log lines carry a level, component, message and `key=value` fields.

## 11. Clean code is enforced by tooling

ESLint with zero warnings (no `debugger`, no stray `console`, functions of 60 lines or fewer), TypeScript strict, Prettier, and the `CLAUDE.md` tree test.
