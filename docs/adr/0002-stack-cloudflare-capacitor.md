# ADR 0002 — Cloudflare Worker + D1, one React app wrapped by Capacitor

Date: 2026-12-14 · Status: accepted

## Context

R0: a simple web page and an Android app over one backend and one database on Cloudflare, always showing the same features and data; no login; online only (user, 2026-12-14). Deploys and APK releases happen in CI on every merge to `main` (R13).

## Decision

- **One Worker** (`apps/api`, Hono) serves both the API (`/api/*`) and the web build (Workers static assets), so web and API share an origin and deploy together. **D1** is the database.
- **One React + Vite app** (`apps/web`) is the UI for both shells; **Capacitor 8** packages it as the Android app (Capacitor 9 needs Node 24). Features can't drift between web and Android because there is one codebase.
- **A pure `packages/domain`** holds the learning rules (schemas, spaced repetition, sessions), shared by Worker and UI.
- **zod 4** schemas validate imports and requests and export JSON Schema (`z.toJSONSchema`) for the prompts (R3).
- **API tests run on Node with `node:sqlite`** behind the same `Db` interface as D1, not in `@cloudflare/vitest-pool-workers` (it requires Vitest 4; the repo uses Vitest 5).
- **The APK is signed with one fixed release key** stored as GitHub secrets, so each release installs over the previous one.

## Consequences

- Online only: no offline queue (backlog).
- D1 SQL must stay within what both D1 and Node's SQLite accept (plain SQLite; no extensions).
- The APK talks to the production URL; a PR's APK artifact therefore uses production data.
- Without the Cloudflare and keystore secrets the deploy and release jobs skip (they pass, doing nothing).
