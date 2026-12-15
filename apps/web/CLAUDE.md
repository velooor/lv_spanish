# apps/web — the one UI for web and Android

> **CLAUDE tree** · parent: [root](../../CLAUDE.md) · children: none · spec: [DESIGN.md](../../docs/DESIGN.md), [REQUIREMENTS.md](../../docs/REQUIREMENTS.md)

## What is here

| Path              | Holds                                                                  |
| ----------------- | ---------------------------------------------------------------------- |
| `src/App.tsx`     | Shell: top bar, hash screens (`#/stats`, `#/admin`, `#/settings`), ← → |
| `src/Nav.tsx`     | The floating glass nav with the gliding highlight                      |
| `src/auth.ts`     | The device's session token (R17); `useSignedIn`                        |
| `src/google.ts`   | Google sign-in: web button, Android account picker (R17)               |
| `src/keys.ts`     | Keyboard-only use (R15): `useKeys`, `digitOf`, `isGo`                  |
| `src/screens/`    | Train (R5, R6), topic picker, Stats (R8), Settings (R12), SignIn (R17) |
| `src/exercises/`  | One component per exercise type, and the 🔊 `Speak` button (R16)       |
| `src/admin/`      | Materials: topics, JSON import, prompts with copy buttons, manual word |
| `src/api.ts`      | Client for docs/API.md, given through context (tests pass a fake)      |
| `src/platform.ts` | Date, clipboard, storage, native flag, version, speech (injectable)    |
| `src/version.ts`  | App versions (1.<run>) and the latest-release check (R12)              |
| `src/styles.css`  | The design system of docs/DESIGN.md                                    |
| `public/icon.svg` | The icon master: flag in EU stars with Ñ; favicon and top bar (R10)    |
| `assets/*.png`    | Icon and splash sources rendered from icon.svg (DESIGN.md § Icon)      |
| `android/`        | Capacitor 8 project (signing + version from CI env, see build.gradle)  |
| `.env.android`    | The APK's API base (production); CI's `API_BASE` overrides it          |
| `e2e/`            | Playwright smoke test on a real local Worker + fresh D1 (port 8790)    |

## Rules

- Web and Android show the same features (R0); a platform difference needs the user's order and a line under REQUIREMENTS "Deviations".
- Learning rules come from `@lvs/domain`; screens never decide what is due.
- New UI copies its twin (DESIGN.md § Components) and joins every rule of the twin's class, reduced motion included.
- UI text is Russian; Spanish text carries `lang="es"` (it picks the Spanish display font).
- Every new control works from the keyboard (R15): reachable with Tab, and a shortcut through `useKeys` when it is a training step.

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
