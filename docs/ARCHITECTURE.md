# Architecture

> Index: [docs/CLAUDE.md](CLAUDE.md) · requirements: [REQUIREMENTS.md](REQUIREMENTS.md) · endpoints: [API.md](API.md) · look: [DESIGN.md](DESIGN.md) · decision: [ADR 0002](adr/0002-stack-cloudflare-capacitor.md)

## Components

```
apps/web (React + Vite) ──fetch /api──▶ apps/api (Cloudflare Worker, Hono) ──▶ D1 (SQLite)
   │  same build, wrapped by Capacitor           │ also serves apps/web/dist as static assets
   ▼                                             ▼
Android APK (WebView, API = production URL)   packages/domain (pure: schemas, SRS, sessions)
```

- **`packages/domain`** — pure TypeScript, no I/O and no clock ("today" and a random function are passed in). Import schemas (zod, exported as JSON Schema), spaced repetition, session and match builders, distractors, verb forms. Used by both the Worker and the web app.
- **`apps/api`** — the Worker. Validates every request with the domain schemas, reads and writes D1 through a small `Db` interface (the real D1 binding in production, `node:sqlite` in tests), and serves the web build from the same origin (`/` → SPA, `/api/*` → Hono).
- **`apps/web`** — the single UI for web and Android (R0). On the web the API is the same origin; in the APK it is its instance's production Worker (`apiBase` in `src/instances.ts`; `VITE_API_BASE` overrides it). Production: <https://lv-spanish.lv-api.workers.dev> and, for the Polish app, <https://lv-polish.lv-api.workers.dev> (R18, below). The Android build goes to its own `dist-android/`, so `dist/` (the same-origin web build) is never pointed at production. It shares the Cloudflare account (and its free-plan limits) with lv_banking, but nothing else: Worker `lv-spanish` vs `lv-banking`, separate D1 databases, local preview port 8788 vs 8787. `Capacitor.isNativePlatform()` shows the Android-only Upgrade button (the one deviation, REQUIREMENTS).
- **Outside calls from the app**: only two. Settings in the Android app asks GitHub's public API for the latest release (`api.github.com/repos/velooor/lv_spanish/releases/latest`, no token; `src/version.ts`, R12). Pronunciation uses the device's own speech, not a web service (R16).
- Online only: every answer is posted at once; nothing is cached on the device except the topic choice and mode (`localStorage`).

## Database (D1, `apps/api/migrations/*.sql`)

| Table            | Columns (key first)                                                                                                                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `topics`         | `id`, `title`, `position`, `created_at`                                                                                                                                                                                                                                    |
| `words`          | `id`, `es`, `ru`, `note`, `topic_id` (nullable; deleting the topic sets it null), `created_at`, `type` (`WORD_TYPES`, null = not classified; 2026-12-16); unique `(es, ru)`, and the API also refuses a copy differing only in letter case or spaces (domain `dupKey`, R2) |
| `grammar_items`  | `id`, `topic_id`, `sentence` (one `___`), `answer`, `options` (JSON array of wrong options), `hint`, `explanation`; unique `(sentence, answer)`                                                                                                                            |
| `verbs`          | `id`, `topic_id`, `infinitive`, `ru`, `tense`, `forms` (JSON array of 6: yo … ellos); unique `(infinitive, tense)`                                                                                                                                                         |
| `users`          | `id`, `google_sub` (unique), `email` (unique), `name`, `created_at`; row 1 is the owner (R17)                                                                                                                                                                              |
| `auth_sessions`  | `token_hash` (SHA-256 of the session token), `user_id`, `created_at`, `last_seen` (updated at most daily)                                                                                                                                                                  |
| `admins`         | `email` (key, case-insensitive), `added_by`, `created_at`; the owner is not stored here (R19)                                                                                                                                                                              |
| `meta`           | `key`, `value`; `materials_version` is bumped by triggers on every insert, update or delete in `topics`, `words`, `grammar_items`, `verbs` (R20)                                                                                                                           |
| `answer_batches` | `(user_id, id)`, `created_at`: the Android app's answer batches already applied, so a resent batch counts once (R20)                                                                                                                                                       |
| `progress`       | `(user_id, kind, item_id, direction)`, `box`, `due_on` (`YYYY-MM-DD`), `lapses`, `correct`, `wrong`, `last_seen`                                                                                                                                                           |
| `answers`        | `id`, `user_id`, `kind`, `item_id`, `direction`, `correct`, `answered_on` — a log for "answers today" and accuracy                                                                                                                                                         |
| `prompts`        | `kind` (`all`, the one prompt since 2026-12-16), `text`, `updated_at` — seeded once from the domain default, then edited by an admin                                                                                                                                       |
| `schemas`        | `kind`, `json` — written from the domain schema whenever it differs (on read), so the stored copy never disagrees with the code                                                                                                                                            |

`direction`: words `es-ru` / `ru-es`; grammar `gap`; verbs `p0`…`p5` (the person). A row in `progress` exists once an item was answered; no row means **new**.

## Accounts (R17, `apps/api/src/auth.ts`, `apps/web/src/auth.ts`)

- **Sign-in:** the device gets a Google ID token (web: Google Identity Services button, `google.ts`; Android: `@capgo/capacitor-social-login`, because Google blocks sign-in inside WebViews) and posts it to `POST /api/auth/google`. The Worker checks it with WebCrypto against Google's public keys (fetched once per isolate, again for an unknown key id): RS256 signature, issuer, audience = `GOOGLE_CLIENT_ID`, expiry, verified email.
- **Session:** the Worker answers with its own random token (32 bytes) and stores only its SHA-256 in `auth_sessions`. The device keeps the token in `localStorage` (`lvs.session`): it survives restarts and is wiped by uninstalling, so sign-in comes back only after a reinstall or "Выйти". Sessions never expire. A `401` signs the device out.
- **Owner:** migration `0002_users.sql` moves all earlier progress and answers to user 1. The first sign-in whose verified email equals the Worker secret `OWNER_EMAIL` (case-insensitive) takes user 1; anyone else gets a new user. The email is a secret, so it is not in the public repository.
- **Scope:** materials are shared; `progress` and `answers` are filtered and written by `user_id`.
- **Admins (R19, `apps/api/src/admins.ts`):** a user is an admin when their email equals `OWNER_EMAIL` or is in `admins`. The auth middleware refuses with `403` every materials route (`/topics` writes, `/words`, `/import`, `/prompt`, `/schema`) and `/admins` for anyone else; `GET /topics`, sessions, answers and stats stay open to every signed-in user. `GET /me` carries `admin`; the web app hides «Материалы» and shows training on `#/admin` when it is false.
- **Local and e2e:** `wrangler dev --var DEV_LOGIN:1` enables `POST /api/auth/dev` (email only). Local web builds have no Google client id, so the sign-in screen shows an email form instead. Production never sets `DEV_LOGIN` (the route answers 404).
- **Configuration:** repository variable `GOOGLE_WEB_CLIENT_ID` (web build, APK, Worker var `GOOGLE_CLIENT_ID`) and secret `OWNER_EMAIL` (Worker secret). The deploy job stops before deploying when either is missing.

## The session in progress (`apps/web/src/screens/run.ts`)

`App` keeps one `Run` (topics, mode and day as its key; the session, position, score, marks and the exercise already answered) in `RunContext`, above the screens, so leaving Учить and coming back resumes it (user, 2026-12-15; web and Android). `RoundView` takes a kept run with the same key instead of building a new session, and resumes after an answered exercise, so it is never answered twice. «Ещё раз» forgets it.

## Offline (R20, `apps/web/src/offline/`)

- **Local-first in the APK:** `main.tsx` gives the native build `createOffline(...).api`, which answers `topics`, `session`, `answer` and `stats` from the copy on the phone with the same domain rules the Worker uses (`materialFor` + `buildSession`, `review`, `statsReport`); every other call goes to the server. The web build talks to the server as before.
- **The copy** (`offline/store.ts`, in `localStorage`): `lvs.offline.snapshot` is the server's state at the last sync (materials, the learner's progress, answer counts per day, versions, user id); `lvs.offline.outbox` holds answer batches `{ id, userId, today, answers }` not yet confirmed. What the learner sees is the snapshot with the outbox replayed over it (`progressView`, `tallyView`), so an answer counts at once and nothing is lost when a sync replaces the snapshot. `lvs.offline.me` keeps the last known account for offline use.
- **Sync** (`syncOnce`, one at a time): on start, on `online`, on returning to the foreground, on leaving Учить, at the end of a session, on «Обновить сейчас», after every change to the materials, and 5 s after the last answer (`afterPause`), not once per answer (user, 2026-12-15). Who is signed in is remembered (`lvs.offline.me`, set at sign-in), not asked each time. First the account's outbox: batches never sent yet of the same day are joined into one request (`compact`, at most 100 answers; a batch already tried keeps its id, as the server may have applied it), each marked `tried` before it leaves, sent with its id (`POST /api/answers`), removed only after the server confirmed it, and then applied to the copy by the server's own rule (`applyBatch`, which also moves `progressVersion` by its answer count). Then `GET /api/sync?materials=<v>&progress=<v>`: materials only when `materials_version` changed, progress only when the server's answer count differs from the copy's, that is when the learner studied on another device. Requests give up after 8 s (`timeoutFetch`); a failure keeps everything for the next sync.
- **Statistics are never lost:** a batch is saved before the next exercise shows; it carries the day it was answered, which the server uses for review and `answered_on`; its id makes a resend (a lost reply) count once; batches are tagged with the user id and sent only under that account (sign-out keeps them for the next sign-in of the same account). Batch ids are a UUID plus a counter, so two batches never share one.

## Instances (R18, ADR 0003)

One code base, one app per learned language: **Español en marcha** (`spanish`, the default) and **Krok po kroku** (`polish`).

| What                   | Spanish                        | Polish                                           |
| ---------------------- | ------------------------------ | ------------------------------------------------ |
| Web build              | `npm run build -w @lvs/web`    | `VITE_INSTANCE=polish npm run build -w @lvs/web` |
| Worker (wrangler)      | `lv-spanish` (top level)       | `lv-polish` (`--env polish`)                     |
| D1                     | `lv_spanish`                   | `lv_polish`                                      |
| `LANGUAGE` var         | `es`                           | `pl`                                             |
| Android flavor, app id | `spanish`, `dev.lvspanish.app` | `polish`, `dev.lvpolish.app`                     |
| APK in each release    | `lv-espanol.apk`               | `lv-polski.apk`                                  |

- **Domain:** `language.ts` holds what differs in the learning rules (persons, tenses, articles, regular-form guess, phrases, speech locale). Import and JSON schemas, default prompts and `buildSession` take a `Language`; the Worker passes `languageFor(env.LANGUAGE)` (an unknown code fails loudly), the web app `languageFor(instance.language)`.
- **Polish import shape:** words come as `{ "pl", "ru", "type", "note"? }` in the file's `words` section and are stored in the `es` column like every word (column names mean "the learned language"); verbs have `forms` keyed `ja, ty, on, my, wy, oni` and the tenses `terazniejszy`, `przeszly`, `przyszly`. The web app checks a paste with the same schema and sends the sections to the server as pasted.
- **Web:** `instances.ts` (plain data, also read by `vite.config.ts`) → `InstanceContext` (`instance.ts`: `useInstance`, `useLanguage`). `index.html` gets the title, icon and `data-instance` at build time.

## Spaced repetition

Pure functions in `packages/domain/src/srs.ts` (R7):

- Boxes 0–6 wait `0, 1, 2, 4, 8, 16, 32` days (`INTERVALS`).
- `review(state, correct, today)`: correct → box + 1 (max 6), `due_on = today + INTERVALS[box]`; wrong → box 0, `due_on = today`, `lapses + 1`. A correct answer to an item that is not yet due (extra practice) changes nothing but the counters, so practice can't push items away early; a wrong one still resets it.
- `isDue(state, today)`: no state (new) or `due_on ≤ today`.
- Priority (`compareByPriority`): due before new; among due, more lapses first, then lower box, then older `due_on`.

## Sessions (`packages/domain/src/session.ts`)

`buildSession({ words, grammar, verbs, progress, mode, today, size, rng })` returns a list of exercises; the client checks the answer at once (animations, no round trip) and posts it.

- **Lessons** (user, 2026-12-23: "repeats are separate lessons", "all lessons are new words", the same in every mode). The client counts the lessons of each mode (`lesson`, from 1, kept on the device; the Worker and the offline Android app build the same session from it). **Every 6th lesson is a repeat** (`REPEAT_EVERY`), the five before it bring new material; the session says which it is (`lesson: 'new' | 'repeat'`). `pickLesson` chooses the units for every mode:
  - **New lesson**: only never-seen units (`seen` undefined: no direction of the item was answered). At most `NEW_WORDS_PER_LESSON` (5) words, whose cards come first and tests after; due items are not mixed in. When nothing is new, the lesson is a repeat.
  - **Repeat lesson**: only seen units, the **oldest `lastSeen` first** (`compareByAge`; due or not, ties at random). No cards, no new items. `practice` is true when none of them is due. When nothing was seen yet, the lesson is a new one.
- **mixed** (default): a new lesson has 5 new words (a `learn` card each, then a `choice` ES → RU), then new grammar and verbs up to the size. A repeat lesson is every seen item of every kind (words in both directions, gaps, verb forms and tables), oldest first. Every 8 exercises a `match` round of the lesson's own words is inserted when it has ≥ 5.
  - **Related tasks** (user, 2026-12-15), in a new lesson: right after a word's ES → RU test come up to 2 tasks related to it (`relatedTo`): a `verb` exercise of the verb whose infinitive is the word, and a grammar `gap` whose answer is the word (with or without its article), the infinitive or one of the verb's forms. Due ones first (one verb, one gap); when none is due, one related task. They are found in the whole bank (`related` in the input; the Worker loads every verb and grammar item for Mixed), so a verb imported under another topic still follows its word. Each task appears once per session.
- **learn**: 5 `learn` cards of this lesson's words, then a `choice` test of each (user, 2026-12-23: a card alone wrote no progress, so every lesson showed the same words).
- **test**: `choice` exercises of the lesson's words, both directions; a new lesson has 5 words.
- **match**: `match` rounds of 5 pairs, direction alternating, from the lesson's words (a new lesson: never-seen ones); answers are recorded, so the next lesson has other words.
- **grammar** / **verbs**: only that kind, new items in a new lesson, the oldest seen in a repeat one.
- **Verb tables** (user, 2026-12-16): in **verbs** and **mixed**, a verb with `TABLE_MIN` (3) or more persons among the picked units becomes one `table` exercise (`withTables`), where its first person was; it counts as one exercise of the session. Its `tiles` are the six forms plus up to `TABLE_DECOYS` (2) wrong ones: `regularForm` guesses (Spanish), then forms of the same infinitive in another tense (both languages); never a text equal to a form; equal forms stay separate tiles. The client posts six answers, `p0`…`p5`. In Mixed, a word's related task stays a single form, and a table is skipped when one of its persons is already in the session.
- **Nothing to repeat is due**: a repeat lesson asks the oldest items even when none is due (`practice: true`); the UI says "Повторение… дополнительная практика". The UI labels a lesson «Новый материал» or «Повторение».
- **Cost** (2026-12-15, after HTTP 503 "Worker exceeded CPU time limit" on the Polish bank of ~940 words): the free Workers plan allows about 10 ms of CPU per request, so a session builds exercises only until it is full (`size`), never one per candidate. Distractors are sampled from pools over `SAMPLE_FROM` (64), not shuffled whole. Mixed links words to verbs and grammar through `relatedIndex` (normalised once per session). The Worker reads the words table once (the topics' words are filtered from the bank), and in Mixed the grammar and verbs once. A big-bank test in `session.test.ts` counts the random calls to keep it so.
- Options: 4, exactly one correct; distractors of the word's `type` from the same topic, then from the bank, then any word of the topic and the bank (no filter when the type is null), never equal to the answer text (user, 2026-12-16). Verb distractors: other persons' forms plus a regularised form (`regularForm`, for presente, indefinido, imperfecto and futuro).

## Seeding

On `GET /api/prompt` and `GET /api/schema` the Worker inserts the prompt when missing (the language's `defaultPrompt` in `packages/domain/src/prompts.ts`, stored under kind `all`), upgrades a stored prompt still equal to an earlier default (`PREVIOUS_PROMPTS`, empty since the one prompt replaced the three per-kind ones on 2026-12-16; migration 0005 dropped those and their schemas; an edited prompt is kept) and rewrites a stored schema that differs from the code's. No seed migration, no manual step.

## Build and run

- Local: `npm run preview` (root) builds the web app and runs `wrangler dev` on <http://localhost:8788> with a local D1 (migrations applied first). The Stop hook (re)starts it ([WORKFLOW §9](WORKFLOW.md#9-push-rules)).
- Local Polish app (R18): `VITE_INSTANCE=polish npm run build -w @lvs/web`, then in `apps/api`: `npx wrangler d1 migrations apply DB --local --env polish --persist-to <dir>` and `npx wrangler dev --local --env polish --port 8789 --var DEV_LOGIN:1 --persist-to <dir>`. A separate `--persist-to` keeps it off the Spanish preview's local state (TROUBLESHOOTING). Both previews serve `apps/web/dist`, so rebuild Spanish afterwards. Android: `VITE_INSTANCE=polish npm run android -w @lvs/web`, then pick the `polishDebug` variant in Android Studio.
- CI/CD and releases: [WORKFLOW §10](WORKFLOW.md#10-cicd-githubworkflowsciyml-pinned-by-toolsreposrccitestts).
