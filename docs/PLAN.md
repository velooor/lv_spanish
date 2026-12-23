# Development plan

Status legend: `[x]` done and verified · `[~]` in progress · `[ ]` to do. Add `— YYYY-MM-DD note` when ticking an item.
Requirement ids in brackets. Reviews: after each phase (and when a run of autonomous work ends), re-read the requirements against the code and add any gap here as a new item (WORKFLOW §5).

## Phase 0 — Bootstrap (2026-12-14)

- [x] Repo at `~/dev/lv_spanish`, git on `main` — 2026-12-14
- [x] Working setup carried over from lv_banking without the security parts (user's rule, 2026-12-14): CLAUDE tree, `docs/` (WORKFLOW, CODING_STANDARDS, TROUBLESHOOTING, PLAN, REQUIREMENTS, OPEN_QUESTIONS), Claude hooks (remember, merge guard, stop check), lefthook + tracked `.githooks` (pre-push refuses `main`), CI (`check`, `ai-review`), automerge workflow, PR template, AI review rules — 2026-12-14
- [x] npm workspaces, TypeScript strict, ESLint strict-type-checked (zero warnings), Prettier, Vitest with coverage gates (80 % / 90 % domain) — 2026-12-14
- [x] GitHub repository `velooor/lv_spanish` (public) created by Claude on the user's order (Q1) — 2026-12-14
- [x] **User** (Q4): Cloudflare login and secrets; D1 `lv_spanish` created, `API_BASE` set — 2026-12-14; `apps/api/src/config.test.ts` pins the Worker and D1 names apart from lv_banking
- [x] **User** (Q2): `automerge` label and `AUTOMERGE_TOKEN` — 2026-12-14
- [x] APK signing key generated and stored as secrets on the user's OK (Q5) — 2026-12-14
- [x] Stop hook also skips the Gradle files `cap sync` regenerates on every push — 2026-12-14
- [x] Stop hook ignores git-ignored files (no false "code changed" after Android builds); `.env.android` committed — 2026-12-14
- [x] Push hook also builds and syncs the Android project for Android Studio; Android builds into `dist-android` (user's rule) — 2026-12-14
- [x] PR #1 merged by automerge — 2026-12-14; its **deploy failed** (malformed `CLOUDFLARE_API_TOKEN`, TROUBLESHOOTING), the user reset the token; PR #2's merge deployed and released `v1.16` — 2026-12-14
- [ ] **User** (Q2, optional): `ANTHROPIC_API_KEY` for the AI review (not wanted for now, 2026-12-14); the job runs after `check`

## Phase 1 — Requirements and stack (2026-12-14)

- [x] Requirements R0–R13 written from the user's message, open points in `OPEN_QUESTIONS.md` — 2026-12-14
- [x] Stack chosen: Worker + D1 + React/Vite + Capacitor (ADR 0002); `ARCHITECTURE.md`, `API.md`, `DESIGN.md` — 2026-12-14
- [x] User's rules saved: deploy + APK release on every merge to `main`; every doc linked from another doc (checked by `claudeTree.test.ts`) — 2026-12-14

## Phase 2 — Domain (`packages/domain`)

- [x] Import schemas (words, grammar, verbs) + JSON Schema export + default prompts [R2, R3] — 2026-12-14
- [x] Spaced repetition `review`, `isDue`, `priority` [R7] — 2026-12-14
- [x] Session builder (mixed, learn, test, match, grammar, verbs), distractors, verb forms [R5, R6] — 2026-12-14
- [x] Stats aggregation [R8] — 2026-12-14

## Phase 3 — API (`apps/api`)

- [x] D1 migration, `Db` interface (D1 + `node:sqlite` for tests) [R0] — 2026-12-14
- [x] Topics, words, import, prompts/schemas with lazy seeding [R1–R4] — 2026-12-14
- [x] Session, answers, stats [R5–R8] — 2026-12-14

## Phase 4 — Web (`apps/web`)

- [x] Theme, layout, nav, flag favicon [R9, R10] — 2026-12-14 checked in screenshots (phone and desktop)
- [x] Train: all modes with animations, topic picker [R5, R6] — 2026-12-14 tried on the local preview; component tests
- [x] Stats [R8] — 2026-12-14
- [x] Admin: topics, import with preview, prompts with copy buttons, manual word [R1–R4] — 2026-12-14
- [x] Settings with version and Android-only Upgrade [R12] — 2026-12-14
- [x] Word list per topic on the admin page: browse, edit, move, delete [R14] — 2026-12-14 (gap from the end-of-phase review)

## Phase 5 — Android (Capacitor)

- [x] Capacitor project, launcher icons from the flag, API base = production, signing and version from CI [R0, R10] — 2026-12-14 (Capacitor 8: 9 needs Node 24); APK build verified only in CI (no local Android SDK)

## Phase 6 — CI/CD and local review

- [x] CI: `check` → `e2e` → `android` (APK artifact on PRs) → on `main`: `deploy` + `release` [R13] — 2026-12-14; deploy and release wait for the secrets (Q4, Q5)
- [x] Stop hook: rebuild and (re)start the local preview at http://localhost:8788 when work is ready — 2026-12-14
- [x] End-of-phase review of R0–R13 against the app — 2026-12-14: R0–R12 met on the local preview and in tests; R13 waits for the Cloudflare and signing secrets (Q4, Q5). Gaps found go to the backlog below (word list per topic, the first real deploy check)

## Phase 7 — After the first release

- [x] Review of the user's first message against REQUIREMENTS and the app — 2026-12-14: every point is covered (admin topics, three JSON kinds, prompts and schemas in the DB with copy buttons, manual word, learn / test both ways / mixed / match from the bank, spaced repetition, dark theme with motion, flag icon, no login, CI/CD with APK release, docs and hooks). One gap: the Upgrade button opened the release page, not the APK
- [x] Upgrade downloads the newest APK directly; in the Android app links open through the system browser [R12] — 2026-12-14
- [x] Production checked after the first successful deploy — 2026-12-14: https://lv-spanish.lv-api.workers.dev serves the app (title Español en marcha), `/api/topics`, `/api/prompts` (3 seeded), `/api/schemas`, `/api/stats` answer; release `v1.16` has the signed `lv-espanol.apk` (3.4 MB) and the latest-download link resolves to it
- [x] Deploys show under the repository's Deployments (environment `production`, live URL) — 2026-12-14
- [ ] **User**: install the APK on the phone and try Upgrade (needs the APK from this PR's merge)

- [x] Redesign on lv_banking's main points (user: "the visual design is boring"): near-black glass, glow as meaning, Bricolage + Onest, the session runway, a glowing Progress hero with count-up, the floating nav with a gliding highlight [R9] — 2026-12-14; screenshots on phone and desktop
- [x] Background: the Spanish flag and part of a big EU star ring under a dark filter, web and Android [R9] — 2026-12-14; the flag is the user's waving-flag photo
- [x] Learning on the keyboard alone (user: "keys only, no choices"): Enter always goes on, Enter on the summary, [ ] modes, T topics with digits/A/Enter, a key legend, hints always on the web [R15] — 2026-12-14
- [x] Progress explains "0 known": the words in progress and the four-days rule [R8] — 2026-12-14
- [x] Keyboard-only web app: number keys, Enter, Space, ← →, Esc, key badges on desktop [R15] — 2026-12-14
- [x] Icon: the Spanish flag in the ring of EU stars with Ñ; favicon and Android launcher icons regenerated [R10] — 2026-12-14; then no blue background and filling the whole square (user)

## Phase 8 — Backlog, first round (branch `feat/backlog-1`, user: "go on backlog", 2026-12-14)

- [x] Icon: bigger stars (user: "stars should be bigger"), favicon and Android launcher icons regenerated [R10] — 2026-12-14; checked at 16 and 32 px on light and dark
- [x] No duplicates in the database: imports and hand-added words ignore letter case and extra spaces when comparing (user) [R2, R4] — 2026-12-14; production had no words yet, so nothing to clean
- [x] The words prompt requires the article on every noun; untouched stored prompts upgrade to the new default [R3] — 2026-12-14
- [x] Every prompt ends with an example of the expected JSON, valid against its schema (`PROMPT_EXAMPLES`) [R3] — 2026-12-14
- [x] Settings says whether a newer APK exists (GitHub's latest release vs the installed version) [R12] — 2026-12-14
- [x] Pronunciation: 🔊 and S say the Spanish aloud; native text-to-speech in the app, the browser's speech on the web [R16] — 2026-12-14

## Phase 9 — Shared app (user, 2026-12-15)

- [x] Mixed brings a word's related tasks: its verb conjugation and the grammar gaps it fills, from any topic, and keeps a third of the session for grammar and verbs [R6] — 2026-12-15
- [x] Accounts: Google sign-in (web button, Android account picker), progress and statistics per person, materials shared, the owner's email claims the earlier learning, sign-in only without a session [R17] — 2026-12-15; checked locally with the dev sign-in; production waits for the Google setup (OPEN_QUESTIONS Q9); `/privacy.html` added because Google requires it to publish
- [x] Polish instance: the plan as ADR 0003 (proposed); auth reads its client id and owner from configuration, nothing Spanish-specific [backlog] — 2026-12-15
- [x] Polish instance "Krok po kroku": one code base, two apps (own Worker `lv-polish`, D1 `lv_polish`, site, APK `dev.lvpolish.app`, users, materials); Polish prompts, schemas and verbs; Polish flag with the EU stars, Ł icon; CI deploys and releases both [R18, ADR 0003] — 2026-12-15; checked locally on a Polish Worker and a Polish debug APK; production needs OPEN_QUESTIONS Q10
- [x] Google's sign-in button without the white box around it (user, 2026-12-15) [R17] — 2026-12-15; checked with the real client id
- [x] Rule: every request is for both apps unless the user names one; the Stop hook asks for the other app's twin, and a repo test keeps one-app values out of shared code (user's rule, 2026-12-15) [R18] — 2026-12-15
- [x] Web Settings link to the newest APK of the app (both apps, each its own APK) [R12] — 2026-12-15
- [x] Krok po kroku's materials, filled by Claude in production at the user's request ("A2–B1 of the Krok po kroku students' book… for my parents, who read Sienkiewicz in the original"), 2026-12-15: 20 topics, 941 words, 393 grammar gaps, 150 verb tables. All original text on the book's A2–B1 themes and grammar (nothing copied from the book), plus history, literature, Sienkiewicz's world and old literary Polish. Checked with the app's Polish import schemas, loaded through `/api/import` (dry run first; duplicates skipped) with a temporary owner session, deleted afterwards
- [x] Krok po kroku's background: the waving Polish flag with the official coat of arms (public domain), in the Spanish flag's style (user, 2026-12-15) [R9, R18] — 2026-12-15; the first, hand-drawn eagle was rejected by the user; checked on the local Polish preview
- [x] Topic picker: number keys and their badges only when there are at most 9 topics; a longer list has none (user, 2026-12-15) [R15] — 2026-12-15
- [x] All topics are trained by default, until the learner picks topics (user, 2026-12-15) [R5] — 2026-12-15
- [x] #13 and #14 reached main through one PR (they had merged into their stack branches); the merge guard now blocks PRs with a base other than main [WORKFLOW §9] — 2026-12-15
- [x] Sessions over a big bank no longer hit the Worker's CPU limit (HTTP 503 on the Polish app with all topics): build only what the session needs, sampled distractors, indexed related tasks, each table read once [R5, R6] — 2026-12-15; Mixed with 20 topics 400 → 2 ms in the domain, 0.45 → 0.04 s on the local Worker
- [x] Big text or display size on the phone (user, 2026-12-15: a parent's phone): the menu stays on the screen with all labels, big words and numbers fit, buttons wrap instead of overlapping [R0, DESIGN] — 2026-12-15; checked at 320 px × 200 % text, 320 × 160, 360 × 130, 390 × 100 and desktop
- [x] Admins for the materials (user, 2026-12-15): only admins see and change «Материалы»; the owner always, others added and removed by email on that page [R19] — 2026-12-15; API, web and e2e tests
- [x] Grammar: the sentence's translation shows from the start, grey and small under the sentence (user, 2026-12-15) [R6] — 2026-12-15
- [x] Menu highlight off its tab after switching (user's screenshot, 2026-12-15): measured again when tabs resize or the admin tab arrives [DESIGN] — 2026-12-15; reproduced with a slow `/me` in a browser (highlight x 254 w 119 vs tab x 284 w 89), fixed to match
- [x] Android: swipe sideways to switch screens (user, 2026-12-15) [R0 deviation, DESIGN] — 2026-12-15; unit tests for the gesture and the APK-only switching
- [x] Offline study in the Android app with smart sync; no answer lost, the server's statistics updated on reconnecting (user, 2026-12-15) [R20] — 2026-12-15; domain, API and web tests, and a browser run as the Android app (offline: 2 answers queued and counted; online: the server got both, the outbox emptied)
- [x] Fewer sync requests and the session survives switching screens (user, 2026-12-15) [R5, R20] — 2026-12-15; answers sent after a 5 s pause, on leaving Учить and at session end, joined into one request; no progress download after a confirmed send; browser run as the APK: 4 answers → 1 send + 1 check of 133 bytes

## Phase 10 — Materials v2 (user, 2026-12-16; both apps: web, Worker, both D1s, APK offline)

- [x] Verb tables: a verb with three or more persons to ask comes as its whole table (six rows from tiles, two wrong tiles), in «Глаголы» and Mixed, Spanish and Polish, online and offline in the APK [R6] — 2026-12-16; domain, web and offline tests; local preview screenshots on phone and desktop (user's answer: verbs make sense in Polish too)
- [x] Wrong options of the same word type: `words.type` (migration 0005), required from the AI, optional by hand, shown in the word list [R2, R6] — 2026-12-16; domain and API tests
- [x] One import JSON (`words`, `grammar`, `verbs`), one prompt, one schema; the three per-kind prompts, schemas and kind tabs removed on request (migration 0005 deletes the stored ones) [R2, R3] — 2026-12-16; domain, API, web and e2e tests
- [x] Materials: «Администраторы» right after the topics, the long word list last [R19] — 2026-12-16
- [x] Words: one «Тема» list for showing and adding; a new word shows at once [R4, R14] — 2026-12-16 (before, the list did not reload after «Добавить слово»)
- [x] Every existing word of both production D1s classified and `words.type` written once, so test options are of the same type (user, 2026-12-16: "for existing - fulfill by yourself now as one time action") [R6] — 2026-12-16; `lv_spanish` 488 words, `lv_polish` 941, none left NULL; Polish multi-word nouns typed noun, verb phrases verb; the write bumped `materials_version`, so the APK downloads the typed words on its next sync
- [x] Lessons: five of new material (5 new words, then new grammar and verbs), then one repeat lesson of what was seen, oldest first; Learn tests its cards so lessons stop repeating; every mode, web and APK, the Worker and offline [R5, R6] — 2026-12-23; domain, API and web tests (lesson counter on the device, label «Новый материал» / «Повторение»)
- [x] Mixed shows new-word cards again: with many learned words due they used up the word share and no new word came (user, 2026-12-16) [R5, R6] — 2026-12-16; domain test that fails without the fix
- [x] Duplicate check on import checked for words, grammar and verbs (user, 2026-12-16) [R2] — 2026-12-16; already in place for all three (bank-wide, case and spaces ignored, also within the paste); added the missing grammar and verb near-duplicate test; no duplicates in either production D1

## Backlog

- Typed answers (write the word, not only choose)
- Stats charts over time
- Undo an import
- Swipe between screens and pull to refresh, as in lv_banking (not part of the 2026-12-14 redesign)
