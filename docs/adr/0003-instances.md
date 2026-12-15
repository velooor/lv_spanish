# ADR 0003 — One code base, several language instances (Spanish, then Polish)

Date: 2026-12-15 · Status: proposed (backlog; nothing built yet)

## Context

The user will need a second app for learning Polish (2026-12-15): everything similar, the same code base, but its own users, materials, title, background and icon. CI/CD should then deploy two databases, two Workers, two web sites and two APKs.

## Decision (proposed)

- **An instance is configuration, not a fork.** `instances/<id>.json` holds what differs: Worker name and URL, D1 name and id, Android app id and APK name, app title, the language pair and its speech code (`es-ES`, `pl-PL`), colours, background images and icon, the Google OAuth client ids.
- **Builds read the instance.** `wrangler.jsonc`, `capacitor.config.ts` and the web build get their values from the chosen instance (`INSTANCE=spanish|polish`); the UI's language-specific text (title, kicker phrases like "¿Cómo se dice?", the `lang` attribute) comes from the instance, not from the code.
- **CI runs a matrix over instances:** per instance the D1 migrations, the Worker deploy, the web build and a signed APK release (tags `spanish-v1.N`, `polish-v1.N`). Upgrade links and the newer-version check use the instance's APK name.
- **Users and materials are per instance** because the databases are separate; a person signs in to each app on its own.

## Consequences

- One fix reaches both apps; tests run once for the shared code plus a small check per instance config.
- The domain rules that assume Spanish (verb persons, articles in `dupKey` and `relatedTo`, regular-form guesses) need a language parameter before Polish can use them.
- Groundwork already in place (2026-12-15): accounts read the OAuth client id and the owner from configuration (`GOOGLE_CLIENT_ID`, `OWNER_EMAIL`), with nothing Spanish-specific.
