# apps/web — the one UI for web and Android

> **CLAUDE tree** · parent: [root](../../CLAUDE.md) · children: none · spec: [DESIGN.md](../../docs/DESIGN.md), [REQUIREMENTS.md](../../docs/REQUIREMENTS.md)

## What is here

| Path              | Holds                                                                  |
| ----------------- | ---------------------------------------------------------------------- |
| `src/App.tsx`     | Shell: top bar, hash screens (`#/stats`, `#/admin`, `#/settings`), nav |
| `src/screens/`    | Train (R5, R6), topic picker, Stats (R8), Settings (R12), saved prefs  |
| `src/exercises/`  | One component per exercise type: learn card, options, match round      |
| `src/admin/`      | Materials: topics, JSON import, prompts with copy buttons, manual word |
| `src/api.ts`      | Client for docs/API.md, given through context (tests pass a fake)      |
| `src/platform.ts` | Date, clipboard, storage, native flag, version (injectable)            |
| `src/styles.css`  | The design system of docs/DESIGN.md                                    |
| `public/flag.svg` | Favicon and source of the Android icons (R10)                          |

## Rules

- Web and Android show the same features (R0); a platform difference needs the user's order and a line under REQUIREMENTS "Deviations".
- Learning rules come from `@lvs/domain`; screens never decide what is due.
- New UI copies its twin (DESIGN.md § Components) and joins every rule of the twin's class, reduced motion included.
- UI text is Russian; Spanish text carries `lang="es"`.

## Checks

```sh
npx vitest run apps/web
npm run build -w @lvs/web   # then the local preview: http://localhost:8788 (docs/WORKFLOW.md §9)
```

## When this folder changes, also update

- `docs/DESIGN.md` for any visible change, in the same commit.
