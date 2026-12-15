# ADR 0003 — One code base, several language instances (Spanish, then Polish)

Date: 2026-12-15 · Status: accepted (built 2026-12-15, R18)

## Context

The user will need a second app for learning Polish (2026-12-15): everything similar, the same code base, but its own users, materials, title, background and icon. CI/CD should then deploy two databases, two Workers, two web sites and two APKs.

## Decision

- **An instance is a build choice, not a fork.** `VITE_INSTANCE` (`spanish`, the default, or `polish`) picks an entry of `apps/web/src/instances.ts`: title, learned language, Android app id, APK name, production Worker, icon. `vite.config.ts` writes the title, icon and `data-instance` into `index.html`; the CSS theme and the background's flag layer (`--flag`) follow `data-instance`.
- **The learned language is a domain profile** (`packages/domain/src/language.ts`: `SPANISH`, `POLISH`): verb persons and tenses with their labels, the "regular" wrong form, articles, the phrases on screen, the speech locale. Import schemas, JSON Schemas, default prompts and sessions take the profile (Spanish by default, so the Spanish app is unchanged byte for byte). Data fields keep their names (`es`, `es-ru`): they mean "the learned language"; only the AI's JSON names a Polish word `pl`.
- **The Worker learns its language from configuration:** `LANGUAGE` in `apps/api/wrangler.jsonc` (`es` at the top level; `pl` in `env.polish`, which also names the Worker `lv-polish` and the D1 `lv_polish`). Users and materials are per instance because the databases are separate; a person signs in to each app on its own.
- **Android: one product flavor per instance** (`spanish` = `dev.lvspanish.app`, the default; `polish` = `dev.lvpolish.app`). The Polish name and icons live in `android/app/src/polish/res` and override `src/main`.
- **CI runs `android` and `deploy` once per instance** (a matrix), and each release `v1.N` holds both APKs (`lv-espanol.apk`, `lv-polski.apk`); each app's Upgrade button downloads its own from the latest release. Google sign-in: one OAuth project and web client for both (two origins), one Android client per package (OPEN_QUESTIONS Q10).

## Consequences

- One fix reaches both apps; the tests run once, with Polish cases for the parts that differ.
- `regularForm` has no Polish rule (its classes are too varied), so Polish verb tasks use only the other forms as wrong options.
- Local runs default to Spanish; `VITE_INSTANCE=polish` and `wrangler dev --env polish` give the Polish app (ARCHITECTURE § Build and run).
- A third language is a new profile in `language.ts`, an entry in `instances.ts`, a `wrangler.jsonc` env, a flavor, and a matrix row.
