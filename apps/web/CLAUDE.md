# apps/web — the one UI for web and Android

> **CLAUDE tree** · parent: [root](../../CLAUDE.md) · children: none · spec: [DESIGN.md](../../docs/DESIGN.md), [REQUIREMENTS.md](../../docs/REQUIREMENTS.md)

## What is here

| Path              | Holds                                                                   |
| ----------------- | ----------------------------------------------------------------------- |
| `src/App.tsx`     | Shell: top bar, hash screens (`#/stats`, `#/admin`, `#/settings`), nav  |
| `src/screens/`    | Train (R5, R6), topic picker, Stats (R8), Settings (R12), saved prefs   |
| `src/exercises/`  | One component per exercise type: learn card, options, match round       |
| `src/admin/`      | Materials: topics, JSON import, prompts with copy buttons, manual word  |
| `src/api.ts`      | Client for docs/API.md, given through context (tests pass a fake)       |
| `src/platform.ts` | Date, clipboard, storage, native flag, version (injectable)             |
| `src/styles.css`  | The design system of docs/DESIGN.md                                     |
| `public/flag.svg` | Favicon (R10)                                                           |
| `assets/*.png`    | Flag icon and splash sources; `npx capacitor-assets generate --android` |
| `android/`        | Capacitor 8 project (signing + version from CI env, see build.gradle)   |
| `.env.android`    | The APK's API base (production); CI's `API_BASE` overrides it           |
| `e2e/`            | Playwright smoke test on a real local Worker + fresh D1 (port 8790)     |

## Rules

- Web and Android show the same features (R0); a platform difference needs the user's order and a line under REQUIREMENTS "Deviations".
- Learning rules come from `@lvs/domain`; screens never decide what is due.
- New UI copies its twin (DESIGN.md § Components) and joins every rule of the twin's class, reduced motion included.
- UI text is Russian; Spanish text carries `lang="es"`.

## Checks

```sh
npx vitest run apps/web
npm run build -w @lvs/web   # then the local preview: http://localhost:8788 (docs/WORKFLOW.md §9)
npm run e2e -w @lvs/web     # browser smoke test (needs the build)
npm run android -w @lvs/web # build into dist-android (API from .env.android) + cap sync; the push hook runs it
                            # then open apps/web/android in Android Studio and press Run
```

## When this folder changes, also update

- `docs/DESIGN.md` for any visible change, in the same commit.
