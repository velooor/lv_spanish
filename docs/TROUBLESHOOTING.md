# Troubleshooting history

Look here **before** solving a problem, and add an entry **after** solving anything non-obvious. One entry per problem, newest first within its area. Each entry follows this shape:

> **Symptom** (what you see, with the error text if there is one) · **Cause** · **Fix** (where the fix lives) · date

Keep entries short. If a fix became a rule, link the rule instead of repeating it. Entries dated before 2026-12-14 were learned in lv_banking and still apply to this setup.

## Git and GitHub

- **PRs merged (automerge green) but nothing reached `main` and no main pipeline ran.** · The stacked PRs were opened with `--base <previous PR's branch>`, so each merged into that branch; GitHub retargets to `main` only when the base branch is deleted. · Open one PR from the last branch of the stack to `main` (it carries them all). Every PR's base is `main`; the merge guard hook now blocks other bases. · 2026-12-15
- **The `deploy` job fails: `Invalid format for Authorization header [code: 6111]` / `Authentication error [code: 10000]`.** · The `CLOUDFLARE_API_TOKEN` secret didn't hold a bare API token (a space, line break, quotes, `Bearer`, or the token's id instead of its value). · Roll the token in the Cloudflare dashboard (Workers Scripts: Edit + D1: Edit), set it again with `gh secret set CLOUDFLARE_API_TOKEN -R velooor/lv_spanish`, pasting only the value; the next merge deploys. · 2026-12-14

- **The first push of `main` to a new GitHub repo is refused** by `.githooks/pre-push` (`protectMain.ts`). · The hook protects `main` always, including the very first push. · Push the commit to a `bootstrap` branch, create `main` from its SHA with `gh api repos/<owner>/<repo>/git/refs -f ref=refs/heads/main -f sha=<sha>`, set it as default, delete `bootstrap`. Pushing `.github/workflows` also needs the `workflow` scope: `gh auth refresh -h github.com -s workflow`. · 2026-12-14

- **A lefthook pre-push command never runs (`○ no matching push files`).** · Lefthook 2.3 skips pre-push commands when it finds no new pushed files. · Rules that must always run go in the tracked `.githooks/pre-push` before `lefthook run pre-push` (`core.hooksPath=.githooks`, `no_auto_install: true`). Test hooks against a throwaway bare remote in the scratchpad, not `--dry-run` alone. · 2026-12-11
- **CI can't find a new file that exists locally.** · An unanchored `.gitignore` rule (e.g. `archive/`) also ignored a source folder of the same name. · Root-anchor scratch rules (`/archive/`, `/data/`). Check with `git status --ignored` before pushing new folders. · 2026-12-11
- **Automerge fails with HTTP 403 or "Could not resolve to a Repository".** · The fine-grained `AUTOMERGE_TOKEN` lacked access (repository not selected, Actions read, or Workflows write when the PR changes `.github/workflows`). · Token on this repository only: Contents, Pull requests and Workflows read/write, Actions read. Runs started by a finished CI use `main`'s copy of `automerge.yml`; re-adding the label runs the pull request's copy. · 2026-12-12
- **`gh` commands fail outside the repo folder** (e.g. `gh secret set`). · `gh` reads the repository from the current folder. · Add `-R <owner>/lv_spanish`. · 2026-12-12
- **`Host key verification failed` when testing the GitHub SSH login through `!`.** · No TTY, so ssh can't ask to accept the key. · `ssh-keyscan -t ed25519 github.com`, compare its fingerprint with GitHub's published one, then append to `~/.ssh/known_hosts`. · 2026-12-11

- **„Не удалось собрать занятие: HTTP 503”, only sometimes; `wrangler tail --env polish --format json` shows `outcome: exceededCpu`, "Worker exceeded CPU time limit".** · Session building cost grew with the bank: every candidate got an exercise and a shuffle of the whole bank before the cut to 20, and Mixed scanned every verb and grammar item per word (~800 ms CPU for 20 Polish topics; the free plan allows ~10 ms and tolerates overruns only now and then). · Build only until the session is full, sample distractors, index related tasks, read each table once (ARCHITECTURE § Sessions, "Cost"). To see it: run `wrangler tail` in the background, then repeat the request; each event has `cpuTime`. · 2026-12-15

## Tooling, lint and TypeScript

- **`wrangler dev` dies with `database is locked: SQLITE_BUSY`** when a second local Worker (e.g. the Polish one) reloads. · Both use the same `.wrangler/state`. · Give the second one its own `--persist-to <dir>` (and apply its migrations with the same flag). · 2026-12-15

- **The same Stop hook warning after every push, with a clean tree.** · The push hook runs `cap sync`, which rewrites the tracked `capacitor.build.gradle` and `capacitor.settings.gradle` with the same content but a new mtime. · `GENERATED` in `stopCheck.ts` skips them. · 2026-12-14
- **The Stop hook says "Code changed but docs/ did not … no test did" although `git status` is clean.** · It took the newest file under `apps/` as a code change, and a local Android build or Android Studio writes git-ignored files there (`dist-android/`, `local.properties`, Gradle and Capacitor sync output). · `realStopDeps.newest` now skips every path git ignores (`gitIgnored`, one `git ls-files --ignored` per run). · 2026-12-14
- **A file needed by every clone is missing from git** (`apps/web/.env.android`). · The `.env.*` rule carried over from lv_banking ignores it. · Unignored by name in `.gitignore` (a public URL, no secret); check new dotfiles with `git check-ignore -v <file>`. · 2026-12-14

- **A test file "passes" in a filtered summary but the pre-push hook refuses the push** (`FAIL src/config.test.ts`, `SyntaxError: Expected double-quoted property name`). · Prettier writes trailing commas into `.jsonc`, which `JSON.parse` rejects, so the file failed to load; grepping only the `Tests` line hid the `FAIL` line. · Strip trailing commas before parsing (`apps/api/src/config.test.ts`); when filtering vitest output, keep `Test Files` and `FAIL` lines. · 2026-12-14

- **`npx cap …` fails: "The Capacitor CLI requires NodeJS >=24.0.0".** · Capacitor 9 needs Node 24; the repo runs Node 22 (`.nvmrc`). · Stay on Capacitor 8 (`^8.7.1`) until the repo moves to Node 24. · 2026-12-14
- **A screen test passes locally but fails in CI ("¡Muy bien!" without the score).** · A `useEffect` that reset the score when the session loaded could run after the first answer on a slow runner. · Each session round is its own component keyed by round number, so state starts fresh by remounting (`Train.tsx` `RoundView`). · 2026-12-14

- **`wrangler dev` fails with "Address already in use (localhost:8787)"**, or the page shows another app. · lv_banking's local preview uses 8787. · lv_spanish's preview runs on **8788**. · 2026-12-14
- **A `position: fixed` bottom nav sticks to the top bar.** · `backdrop-filter` (like `transform`) on an ancestor makes it the containing block for fixed children. · No `backdrop-filter` on `.topbar` (`apps/web/src/styles.css`). · 2026-12-14

- **ESLint `max-lines-per-function` warning blocks a commit** (lefthook runs with `--max-warnings 0`). · Functions grow past 60 lines. · Extract sub-components or helpers. Tests, `testing/**` and `test/**` are exempt. · 2026-12-11
- **ESLint "file was not found by the project service"** for `.claude/hooks/*.ts`. · No `tsconfig.json` covers the folder. · `.claude/hooks/tsconfig.json`, which also runs in the `@lvs/repo-tools` typecheck. · 2026-12-11
- **`no-useless-assignment` on `let x = ''` before a `try`.** · The initial value is never read. · Declare `let x: string;` and assign it in both branches. · 2026-12-11
- **`npm install -D x --workspace <new>` printed success but added nothing.** · npm didn't know the new workspace folder yet. · Run a plain `npm install` once after creating the folder, then add the dependency with `-w`. · 2026-12-11
- **zod 4: a `.default()` field fills itself into every `.partial()` patch.** · `Schema.partial()` keeps defaults, so a patch that leaves the field out resets it. · Build the patch schema from the shape without defaults, and pin it with a test. · 2026-12-14

## Running TypeScript directly

- **Need a hook or CLI without a build step.** · Node 22.18+ strips types by default. · Run `node file.ts`. Imports between such files use the `.ts` extension, so the tsconfig needs `allowImportingTsExtensions` and `erasableSyntaxOnly` (see `tools/repo/tsconfig.json`). · 2026-12-11

## Tests

- **A keyboard test does nothing when the key is fired at `window`** (`fireEvent.keyDown(window, { key: 'Enter' })` never reaches a `useKeys` handler). · The test event does not travel like a real key press, which starts at the page. · Fire test keys at `document.body`, as `Keys.test.tsx` does with its `press` helper. · 2026-12-15

- **"Tests 58 passed" while whole files failed to load.** · A file that fails to import counts under `Test Files … failed` and adds no tests. · When filtering Vitest output, grep for `Test Files|FAIL` as well as `Tests`. After deleting a file, grep for its imports. · 2026-12-11
- **A formatted string "equals" yet `toBe` fails.** · `Intl` puts a non-breaking space (U+00A0) in numbers and currencies. Testing Library's text queries normalise it; plain `toBe` does not. · Compare with `.replace(/\s/g, ' ')`, or use `getByText`. · 2026-12-11
- **`as HTMLButtonElement` flagged as an unnecessary cast** in tests. · Use the generic query: `getByRole<HTMLButtonElement>('button', …)`. · 2026-12-11

## Browser and screenshots

- **Playwright: "Executable doesn't exist … chrome-headless-shell".** · The browser build wasn't downloaded for the installed Playwright version. · `npx playwright install chromium-headless-shell`. · 2026-12-12
- **The headless Chrome screenshot is cropped or wider than requested** at about 420 px. · Headless Chrome's minimum window width is about 500 px. · Screenshot at 520 px or more, or use Playwright's viewport. · 2026-12-11
- **A more specific CSS selector silently wins** (a heading renders small or muted). · `.parent p` (0,1,1) beats `.child` (0,1,0). · Scope the rule under the container: `.parent .child`. · 2026-12-11

## Web UI

- **Every lesson in Карточки / Микс shows the same words.** · Learn cards wrote no progress, so their words stayed new, and Mixed mixed due repeats into every session. · Lessons now come as five of new material, then one repeat (`pickLesson`); Learn tests its cards so they are answered (ARCHITECTURE § Sessions). · 2026-12-23

- **The local preview answers `500` on a new route (for example `/api/sync`).** · The local D1 (`.wrangler/state`) was created before a new migration; `wrangler dev` does not apply migrations. · `npx wrangler d1 migrations apply DB --local` in `apps/api` (with `--env polish --persist-to <dir>` for the Polish preview). · 2026-12-15
- **The menu highlight sits off its tab, sometimes past the nav's edge, so the menu looks broken (web and APK).** · The highlight was measured only when the screen changed; the tabs then changed size (the admin's «Материалы» tab arrives with `/me`, R19, and the web font loads late). · `Nav.tsx` measures again on a `ResizeObserver` over the tabs and when their number changes; `Design.test.tsx` pins it. · 2026-12-15
- **A CSS rule like `min-width: min(100%, max-content)` does nothing.** · `max-content` (and the other intrinsic keywords) are not allowed inside `min()`/`max()`/`clamp()`, so the whole declaration is invalid and ignored. · Use `min-width: auto` on a flex item (its min-content) with `flex: 1 1 auto`, plus `max-width: 100%`. · 2026-12-15
- **Google's sign-in button sits in a white rectangle** on the dark page. · The button is an iframe whose page is light; when the embedding element's `color-scheme` (dark, from `:root`) differs, the browser paints the frame's backdrop opaque. · `color-scheme: light` on `.google-button` (`styles.css`). A headless screenshot without a real client id does not show it: test with the real id on an allowed origin. · 2026-12-15

- **Android Google sign-in: `[16] Account reauth failed`** (Credential Manager). · No Android OAuth client matches the installed APK's package + signing SHA-1; here the debug key's SHA-1 had been registered as the release one. · Read the SHA-1 from the APK Google sees: `apksigner verify --print-certs <apk>` (release: `6E:2F:80:0F:…`; debug on this Mac: `C2:EF:80:C8:…`) and register an Android client per package and key in the same project as the web client. · 2026-12-15

- **An SVG shows as a broken image** while the same file looks fine in an editor. · An XML comment containing `--` (e.g. a CSS variable name) makes the whole file invalid. · Never write `--` inside `<!-- -->`; check with `xmllint --noout file.svg`. · 2026-12-15

- **A 3D flip card shows its back side mirrored, or both faces at once.** · `backdrop-filter` on a face breaks `backface-visibility: hidden` in Chromium. · The learn card's faces are solid (`#0e1220`, `backdrop-filter: none`); only flat heroes are glass. · 2026-12-14
- **Pressing → twice quickly moves only one screen** (or a test sees the old screen). · `hashchange` fires asynchronously, so React state still holds the old screen when the second key arrives. · Read the screen from `window.location.hash` in the key handler (`App.tsx`). · 2026-12-14
