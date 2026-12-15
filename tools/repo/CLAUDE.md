# @lvs/repo-tools — repository tooling

> **CLAUDE tree** · parent: [root](../../CLAUDE.md) · children: none · spec: [workflow](../../docs/WORKFLOW.md)

## What is here

TypeScript run straight by Node 22 (type stripping; no build, no dependencies beyond Node built-ins).

- `src/remember.ts`, `src/stopCheck.ts`, `src/mergeGuard.ts`: the logic of the Claude hooks. `mergeGuard.ts` also blocks PRs whose base is not `main`. `.claude/hooks/*.ts` are thin entry points.
- `src/protectMain.ts`: the pre-push rule that refuses pushes to `main` (run from `.githooks/pre-push`).
- `src/claudeTree.ts`: the CLAUDE tree rules, checked by `claudeTree.test.ts` on the real repo.
- `src/instances.test.ts`: both apps from one code base (user's rule, 2026-12-15): no one-app values in shared code, and every app has its icon, Worker, D1, flavor and CI row.
- `src/ci.ts`: a read-only GitHub Actions watcher (`--wait`, `--log <job>`). `src/ci.test.ts` pins the pipeline shape; `automerge.test.ts` pins the automerge workflow.
- `src/aiReview.ts` + `review-rules.md`: the CI AI review. **The rules file is frozen** and changes only on the user's direct order.
- `heavy_checks.sh`: delayed, debounced background full checks.

## Rules

- Every CLI exports `main(argv, deps)` and runs only when executed directly. Side effects (git, gh, claude, fs, clock) are injected, and tests use fakes.
- Imports between files use the `.ts` extension. Only erasable TypeScript is allowed (no enums or namespaces).
- Hooks are silent when nothing changed, block once and then only warn.
- A build the Stop hook should keep fresh is one entry in `BUILDS` (`stopCheck.ts`), not a new branch in the loop.

## Checks

```sh
npx vitest run --project repo
npm run typecheck --workspace @lvs/repo-tools   # also typechecks .claude/hooks
echo '{}' | node .claude/hooks/stop-check.ts     # a changed hook, by hand
```

## When this folder changes, also update

- `docs/WORKFLOW.md` (§8 git, §10 CI, §11 hooks) and the "Enforced automatically" list in the root `CLAUDE.md`.
- `.claude/settings.json` when a hook is added or renamed; `.github/workflows/ci.yml` together with `ci.test.ts`.
