# Workflow — how Claude (and anyone) works on this repo

> **CLAUDE tree** · parent: [docs](CLAUDE.md) · the short rules are in the root [CLAUDE.md](../CLAUDE.md); this file holds the details.

Carried over from lv_banking on 2026-12-14, which adopted the user's portable principles on 2026-12-11. **Security is not needed here** (user's rule, 2026-12-14): lv_banking's git guard, auth, privacy and production-data rules were left out. Their rule 0, "sensitive data never leaves the project folder", doesn't apply to a learning app.

## Precedence

**The user's direct decisions win over these imported principles** (user's rule, 2026-12-11). Where they disagree, follow the decision and record it here:

| Principle                                                     | User's decision (wins)                                                                                                                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule 0: sensitive data never leaves the project folder        | Not applicable: a learning app with no security needs (2026-12-14). Exception ordered by the user (2026-12-15): Google sign-in with per-user progress (R17).     |
| §5: big change → plan, then wait for "go"                     | When told to work autonomously ("no questions", "work as long as possible"), write the plan into `docs/PLAN.md` and proceed. Blockers go to `OPEN_QUESTIONS.md`. |
| §9: production only on the user's direct order                | CI deploys and releases the APK on every merge to `main` (2026-12-14); the merge is the user's order.                                                            |
| §9: commit only when the user asks                            | Commit on feature branches, one step per commit, and **push each ready change to its pull request without asking**: the user merges, or labels it `automerge`.   |
| §11: GitLab CI template                                       | GitHub Actions; same shape.                                                                                                                                      |
| §7: coverage gates of 80 % lines and functions, 70 % branches | 80 %+ everywhere and 90 % for a domain package (stricter).                                                                                                       |
| §7: `tests/unit` mirror folders                               | Tests sit next to the code (`x.test.ts`), the TypeScript and Vitest convention. They still mirror the code one to one.                                           |

Mapping of the principles' placeholders:

| Placeholder                                     | In this repo                                                                                                    |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `<spec>`                                        | `docs/` (index in `docs/CLAUDE.md`; requirements in `REQUIREMENTS.md`, progress in `PLAN.md`)                   |
| `scripts/tools/`                                | `tools/repo/` (workspace `@lvs/repo-tools`, TypeScript run directly by Node 22)                                 |
| `.githooks/pre-commit`                          | `.githooks/pre-commit` → lefthook `pre-commit` (`lefthook.yml`); `npm install` sets `core.hooksPath`            |
| `.githooks/pre-push`                            | `.githooks/pre-push`: refuses pushes to `main` (`protectMain.ts`), then lefthook `pre-push` (typecheck + tests) |
| `<test cmd>` / `<coverage cmd>` / `<build cmd>` | `npm test` / `npm run coverage` (inside `npm run check`) / `npm run build`                                      |

## 1. The docs are the only memory

- `docs/` is the one specification and the only memory that survives between sessions, computers and AI tools. What is not written there does not exist for the next session.
- Never rely on memory from an earlier session. Write anything non-obvious (a service quirk, a fixed bug, a user decision) into the matching doc.
- **Every code change updates the docs in the same session, before answering**, whether it touches a field, button, rule, threshold, text, script, flag, path or source, or removes a feature. A change made only in code is not done. The Stop hook enforces this.
- **No contradictions.** Before finishing, grep `docs/` and the `CLAUDE.md` files for the old wording, names and numbers, and fix every place that no longer matches.
- **Removed on request stays removed.** Write "removed on request YYYY-MM-DD; do not add it back unless asked".
- **Dates are absolute** (`2026-12-14`), never "today".
- **One place per fact.** Write a rule once and point to it. Never copy it into a second file or a `CLAUDE.md`.
- **Lean context.** The root `CLAUDE.md` holds what every task needs. Details live in one `docs/` file per topic. Read the doc for an area before changing its code.

## 2. "Remember" means writing it into the project

When the user says **remember** (or "always", "from now on", "never again"), save it in the project files in the same answer. AI memory alone is not enough. Where it goes:

- **How to work on the code:** the root `CLAUDE.md` if it holds everywhere, otherwise that folder's `CLAUDE.md`.
- **How the app behaves:** the matching `docs/` file (`REQUIREMENTS.md`, `DESIGN.md`, …).
- **Must happen automatically:** a hook in `.claude/hooks/` (logic in `tools/repo/src/`), its entry in `.claude/settings.json`, and one line in the root `CLAUDE.md`.
- **Allow a command without asking:** `permissions.allow` in `.claude/settings.json`, for read-only or project-script commands only.

Mark it "(user's rule, YYYY-MM-DD)" and tell the user in one line where it was saved. The `UserPromptSubmit` hook (`remember.ts`) reminds Claude of this.

## 3. The CLAUDE tree

- **Every code folder has its own `CLAUDE.md`,** linked both ways: `docs/` and every folder under `apps/`, `packages/` and `tools/`.
- **What goes where.** Principles that hold everywhere go in the root, once. A folder's file says only what is true there: what it holds, local rules, checks, and what to update with it. It points to `docs/` and never copies from it.
- **Shape.** Line 3 of every local file is `> **CLAUDE tree** · parent: [root](…/CLAUDE.md) · children: … · spec: …`. The usual sections are "What is here", "Rules", "Checks" and "When this folder changes, also update".
- **Update by hierarchy.** A change updates its folder's `CLAUDE.md` if what that file says has changed, then the root if the summary there changed. A new code folder gets its own file and a link from the root.
- **Enforced** by `tools/repo/src/claudeTree.test.ts`: every unit has a file, links go both ways, the root stays at or under 120 lines, and local files at or under 80.
- **Data folders get no `CLAUDE.md`.**

## 4. Keep the setup at the best standard

- **Lean context.** The root `CLAUDE.md` stays at or under 120 lines and `REQUIREMENTS.md` at or under 25 KB. The Stop hook warns when either goes over.
- **Enforced, not hoped.** A rule that must always hold becomes a hook or a test.
- **Safe permissions.** The allowlist holds only read-only or project-script commands. No interpreter or runner wildcards (`node *`, `npx *`, `npm run *`) and no paths outside the repo.
- **Green and current.** Checks pass, and the docs and code agree. Dead files go to `archive/` (gitignored), not left in place.
- **Up to date with Claude Code.** When a newer feature (skills, hooks, subagents, settings) fits better than the current setup, propose it in one line.

## 5. Before changing code

- **Big change: plan first.** This means a new data flow, a new source, a new screen, retry logic, or anything touching more than about 3 files. Give a short plan (files, approach, risks) and wait for "go". Small UI tweaks can go straight ahead. **When the user has said to work autonomously**, write the plan into `docs/PLAN.md` first and proceed; the user reviews it there.
- **Batch the work.** When the user lists several points, do them all in one pass and answer point by point.
- **Both apps unless the user names one** (user's rule, 2026-12-15). The code base builds two apps (R18, ADR 0003): Español en marcha and Krok po kroku. A request ("change the background", "fix the prompt", "add a button") is for both: web, Worker, D1 and APK. In practice:
  - Shared code reads what differs from `instances.ts` / `language.ts`; never hard-code one app's name, address, locale or phrase (`tools/repo/src/instances.test.ts` fails otherwise).
  - A per-app file changes together with its twin (icon, background, Android icons; the Stop hook's `TWINS` asks when only one side moved).
  - Content in the learned language (prompts, examples, phrases) gets a Spanish and a Polish version.
  - Data fixed by hand in production goes to both D1s (`--env polish` for the Polish one).
  - When something cannot apply to the other app, say so in the answer.
- **Find the twin.** Every new button, screen, picker, tag or animation copies the most similar existing one:
  1. Pick the closest element.
  2. Grep its class across all CSS and TSX. Add the new element to every rule where the twin appears: look, hover, `:disabled`, focus, reduced motion and animations.
  3. Watch specificity, so a more specific selector doesn't silently win.
  4. Never let a container's `font-size` shrink it. Compare it with its twin in a screenshot.
- **Asked for something that already exists means "the same as everywhere".** Do it exactly as the other places do (style, animation, open and close, keys), and name the twins in the plan.
- **Review at the end of a phase** (and at the end of a run of autonomous work): re-read `REQUIREMENTS.md` against the code and the UI, and add each gap to `docs/PLAN.md` as a new dated item. Questions for the user go to `OPEN_QUESTIONS.md`.
- **Risky refactor of uncommitted work:** copy the files to `archive/<date>_<topic>/` first.

## 6. Tests (details in `CODING_STANDARDS.md` §4)

New code ships with tests in the same change. A bug fix comes with a test that fails without the fix: plant the bug, watch the test fail, then restore. Put a test next to its twin with a comment naming the user's request and the date. Once the app has main flows, they get browser tests (Playwright) that join CI after `check`.

## 7. Before you say "done"

- **Fast first, heavy once.** While working, run only checks that take seconds: one test file (`npx vitest run <file>`), `npx eslint <files>`, `npx tsc -p <pkg>`. Don't re-run and don't use subagents for checks.
- **Full checks run in the background.** Use `bash tools/repo/heavy_checks.sh <scratchpad dir> [delay]` with `run_in_background`. It waits 180 s by default and is debounced, so a newer start supersedes an older one. It runs `npm run check` and `npm run build`. Read only the tails of its logs, which go outside the repo.
- **Screenshots aren't heavy.** After a visible change, build, take a headless browser screenshot, look at it, then delete it. Keep the clip inside the viewport (headless Chrome is at least ~500 px wide).
- **Check it yourself.** Don't report "fixed" for something you haven't seen.
- **Rebuild after implementation changes** (the Stop hook does it for every build registered in `BUILDS`, `tools/repo/src/stopCheck.ts`). Skip it when only tests or docs changed.
- **Update the docs**, then **answer briefly**: what changed, how it was checked, and what wasn't done.

## 8. Git

- **The repo holds code and logic only.** Never build output, `archive/`, `data/` or local env files (`.gitignore`).
- **Never `--no-verify` and never `git add -f`.**
- **New files go under git.** The Stop hook stages untracked files; a file that must stay local goes into `.gitignore`.
- **Commit and push freely on feature branches; `main` changes only through pull requests**, merged by the user (or by automerge, which the user starts). Branches and Conventional Commits are in `CODING_STANDARDS.md` §6.

## 9. Push rules

- **Push each ready change without asking**; the user reviews and merges.
- **Several pull requests may be open at once, stacked** (user's rule, 2026-12-15, replacing "one open at a time"): a new PR's branch starts from the previous open PR's branch (its base stays `main`; the merge guard hook blocks `gh pr create`/`edit` with another base, after #13 and #14 merged into branches instead of main, 2026-12-15), so the user can merge them in order without fixing conflicts. When nothing is open, branch from `origin/main`.
- **Before every push, check the pull request is still open** (`gh pr view N --json state`). If it was merged, branch fresh (from the newest open PR's branch, else `origin/main`) and open a new one; never push onto a merged branch.
- **Deploying: CI does it on every merge to `main`** (production Worker + D1 migrations, and a new APK release) (user's rule, 2026-12-14). Claude never deploys by hand and never merges, so production changes only when the user merges.
- **Showing finished work: the local preview, refreshed on every push** by the `push-preview.ts` hook (§11) and when work is ready by the Stop hook. `npm run preview` builds the web app and serves app + API with a local D1 at <http://localhost:8788>; the Stop hook (re)starts it when app code changed and checks passed, and prints the URL. Android: `cd apps/web && npx cap sync android && npx cap open android` (needs Android Studio; Q-list in `OPEN_QUESTIONS.md`).
- **After every push, watch it:** run `node tools/repo/src/ci.ts --wait` with `run_in_background`, so waiting costs no tokens: never poll, loop on `sleep` or re-run it while it runs; its completion notice wakes the session. If a job is red, read `--log <job>`, fix, push and watch again until it's green. **The watcher always runs in the background** (never block the session on it), and when its completion notice arrives Claude reports the result per job without being asked (user's rule, 2026-12-14). Never ask the user to paste logs.
- **"I like it, push"** (or "ship it") means push when ready: heavy checks green, nothing untracked that belongs to the change, a commit message saying what changed and why, then `git push`. Never push red. **"Push now"** means push at once; the pipeline is the check.

## Pull requests

- **Title:** one plain sentence saying what changes for the user, in their words. No Conventional Commit prefix (that is for commits), no file or code names.
- **Body:** the six `##` sections of `.github/pull_request_template.md`, in order, none dropped: **Why** (with links to OPEN_QUESTIONS, PLAN and requirement ids), **What changes for the user** (what they will see first), **How it works** by area with the non-obvious choices, **Data, migrations and deploy** (or "No schema or data change"), **Verification** with real results, and **Risks and follow-ups**.
- When later pushes add work, update the title and body to cover it all (`gh pr edit N --title … --body-file …`).
- **Automerge:** the user labels a pull request `automerge` and `.github/workflows/automerge.yml` merges it (merge commit) once CI has passed on its latest commit. It needs the `AUTOMERGE_TOKEN` secret (a fine-grained token on this repository: Contents, Pull requests and Workflows read/write, Actions read), because a merge made with the built-in token would not start the CI run on `main`. Claude never adds the label or merges, even when asked: the `merge-guard.ts` hook denies `gh pr merge`, the merge endpoint and any labelling with `automerge`. Claude says the PR is ready and the user labels it.
- **A pull request is driven to green by its author.** After every push, watch the CI run; on any red job (the AI review included), read the log, fix, push and watch again until every job passes.
- Commit bodies explain why, not only what; a one-line commit is only for a trivial change.

## 10. CI/CD (`.github/workflows/ci.yml`, pinned by `tools/repo/src/ci.test.ts`)

- **Every pull request and every push to `main` runs the pipeline** (feature-branch pushes are checked through their PR, so a commit is not checked twice). A newer push cancels the older run's jobs, job by job, never on `main`.
- **Running a job by hand:** Actions → CI → **Run workflow**, pick the branch and a job (`all` runs every job). `check` runs with any job that needs it (e2e, android, ai-review).
- **Cheapest first:**
  1. `check`: format, lint, typecheck and tests with coverage gates, then the build. Coverage is uploaded `if: always()` and kept for 14 days.
  2. `ai-review` (after `check`): pull requests only, so each change is reviewed once, and a red build is never reviewed. It does nothing until the `ANTHROPIC_API_KEY` secret exists (not wanted for now, user 2026-12-14).
  3. `e2e` (after `check`): builds the web app and runs the Playwright smoke test (`apps/web/e2e/`) against a real local Worker with a fresh D1 on port 8790.
  4. `android` (after `check`), **once per app** (matrix `spanish`, `polish`; R18): `vite build` for that instance + `cap sync`, then its Gradle flavor as a **signed release APK** when the `ANDROID_KEYSTORE_*` secrets exist (Q5), otherwise a debug APK. Kept as the `apk-spanish` / `apk-polish` artifact for 14 days (try a PR's build from there). Version `1.<run number>`.
  5. **On every push to `main`** (a merge; user's rule, 2026-12-14): `deploy` (after `check` + `e2e`), once per app, applies its D1 migrations and deploys its Worker with its web build (`wrangler … --env polish` for the Polish one), when the Cloudflare secrets exist (Q4), in the GitHub environment `production`, so it is listed under the repository's **Deployments** with a link to the live site (user, 2026-12-14); `release` (after `android` + `deploy`) publishes both signed APKs (`lv-espanol.apk`, `lv-polski.apk`) as GitHub Release `v1.<run number>`, marked latest; each app's Upgrade button downloads its own (R12). Unsigned builds are not released.
  6. A new kind of check joins the pipeline, `ci.test.ts` and this list in the same change.
- **AI review job** (`tools/repo/src/aiReview.ts`). It runs only when the `ANTHROPIC_API_KEY` secret exists.
  - It works in an empty temp folder holding only `rules.md` (from `tools/repo/review-rules.md`), `review.diff` and `changed-files.txt` (both size-capped), with read-only tools, a time limit and a pinned model (`AI_REVIEW_MODEL` overrides it).
  - **Range:** the pull request base, else the push's before-SHA (all zeros means a new branch), else `HEAD~1`.
  - **Out of credit:** the job prints `VERDICT: SKIPPED` with the reason and passes. Every other error still fails it.
  - **Output:** the first line is `VERDICT: OK` or `VERDICT: FINDINGS n`, then at most 10 findings. Exit 0 for OK, 2 for findings, 1 when the review could not run; both 1 and 2 fail the job.
- **The review rules file is frozen.** It changes only on the user's direct order.
- **Linux runners differ from a Mac.** Keep macOS-only calls behind overrides, and keep pixel comparisons local.

## 11. Hooks (`.claude/hooks/` + `.claude/settings.json`)

- `merge-guard.ts` (`PreToolUse`, Bash): denies merging, `automerge` labelling, and `gh pr create`/`edit` with a base other than `main` (logic `mergeGuard.ts`; it ignores quoted text and here-documents, so a commit message or doc edit that only mentions them passes).
- `push-preview.ts` (`PostToolUse`, Bash): after a real `git push` (not text that mentions it), runs `npm run build -w @lvs/web`, then makes sure <http://localhost:8788> answers (starts `npm run preview` detached if not) and prints the URL; then runs `npm run android -w @lvs/web` (the Spanish app into `dist-android`, `cap sync`), so `apps/web/android` is ready to Run in Android Studio. Claude passes both on to the user. Logic `pushPreview.ts` (user's rules, 2026-12-14: every push is checkable on localhost and on Android).
- `remember.ts` (`UserPromptSubmit`): adds the §2 reminder when the prompt says remember, from now on or never again.
- `stop-check.ts` (`Stop`): acts only when code changed since the last check (`.claude/hooks/.last-check`, gitignored); files git ignores (build output, Gradle, local env) never count. It:
  1. Runs `npm test`.
  2. Requires `docs/` to have changed.
  3. Requires tests to have changed when source did.
  4. Checks the size limits.
  5. Asks for the twin in the other app when only one app's file changed (`TWINS`: icon, background, Android icons; user's rule, 2026-12-15).
  6. Stages new files.
  7. Rebuilds each build in `BUILDS` when it is stale (the web app, `apps/web/dist`).
  8. When app code changed and all of the above passed: makes sure the local preview answers on <http://localhost:8788> (starts `npm run preview` detached if not; log in the system temp folder) and prints the URL. "Ready" therefore means tests, docs and a localhost to review (user's rule, 2026-12-14).

  It blocks once, then only warns (`stop_hook_active`), and skips headless runs (`HEADLESS_AI_RUN`). Claude Code loads it only when the session starts in `~/dev/lv_spanish`; from another folder, run it by hand before finishing: `echo '{}' | CLAUDE_PROJECT_DIR=$PWD node .claude/hooks/stop-check.ts`.

- **Hook rules:** plain Node with no dependencies, silent when nothing changed; logic lives in `tools/repo/src/*.ts` with unit tests (`hooks.test.ts`).
- **A new automatic rule** is three things: the hook code, its `settings.json` entry and one line in the root `CLAUDE.md`. Test it by hand: `echo '{}' | node .claude/hooks/<hook>.ts`.
- **Not carried over (yet):** lv_banking's `android-sync.ts` (keeps Android Studio on the latest code). The Android SDK is not installed here (OPEN_QUESTIONS); add its twin when it is.

## 12. Hard-won lessons

- **Synced folders:** never write a running process's output into OneDrive; logs go to the scratchpad. The repo lives outside OneDrive.
- **Compare real paths** (`fs.realpathSync`), not text.
- **Headless browsers:** stop the ones you started, by process id, when done. Code that starts one cleans up on exit and on SIGTERM/SIGINT/SIGHUP.
- **Headless AI runs** (the CI review) can't answer questions. Give them the smallest tool allowlist, and check their output instead of trusting it.
- **The auto-mode classifier** may block commands such as sign-in flows (`gh auth login`). Ask the user to run them with `! <command>`; never work around the block.
