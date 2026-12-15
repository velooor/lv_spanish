# apps/api — the Cloudflare Worker (API + web assets) and D1

> **CLAUDE tree** · parent: [root](../../CLAUDE.md) · children: none · spec: [API.md](../../docs/API.md), [ARCHITECTURE.md](../../docs/ARCHITECTURE.md)

## What is here

| Path                      | Holds                                                                  |
| ------------------------- | ---------------------------------------------------------------------- |
| `wrangler.jsonc`          | Worker name, D1 binding `DB`, static assets from `../web/dist`         |
| `migrations/*.sql`        | D1 schema; append a new numbered file, never edit an applied one       |
| `src/app.ts`              | Hono routes (docs/API.md), validation, error shape, CORS for Capacitor |
| `src/auth.ts`             | Accounts (R17): Google token check, owner claim, session tokens        |
| `src/content.ts`          | Topics, words, imports, prompts and schemas (R1–R4)                    |
| `src/training.ts`         | Sessions, answers, stats (R5–R8) over the domain rules                 |
| `src/db.ts`               | The D1 slice the app uses (`D1Like`) and query helpers                 |
| `src/testing/sqliteD1.ts` | `D1Like` over `node:sqlite` with the migrations applied (tests only)   |

## Rules

- Rules about learning live in `@lvs/domain`; this folder only loads, validates and saves.
- SQL stays plain SQLite so it runs on D1 and `node:sqlite` alike (ADR 0002).
- Every endpoint change updates `docs/API.md`; every schema change adds a migration and updates `docs/ARCHITECTURE.md` § Database.

## Checks

```sh
npx vitest run apps/api
npm run dev -w @lvs/api     # local Worker + local D1 on http://localhost:8788 (needs apps/web/dist)
```

## When this folder changes, also update

- `docs/API.md`, `docs/ARCHITECTURE.md`; the deploy job in `.github/workflows/ci.yml` if wrangler commands change.
