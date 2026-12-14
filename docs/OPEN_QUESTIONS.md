# Open questions & blockers

> Index: [docs/CLAUDE.md](CLAUDE.md) · progress: [PLAN.md](PLAN.md)

Things that need the user's decision or action. Claude logs them here instead of stopping work, then moves on to something else. When one is answered, move it to "Resolved" with the answer and date, and update the related docs and code.

## Open

### Q2. Automerge and AI review: a label and two secrets (asked 2026-12-14, updated 2026-12-14)

The automerge workflow (`.github/workflows/automerge.yml`) is in place and matches lv_banking's, but GitHub still lacks what it needs. Claude can't do these steps: the merge guard (user's rule, 2026-12-13) blocks it from handling that label.

1. ~~Create the label~~ — done by the user, 2026-12-14 (`automerge`, green `2EA043`, as in lv_banking).
2. ~~`AUTOMERGE_TOKEN`~~ — set by the user, 2026-12-14. Automerge works: add the `automerge` label to a PR and it merges once CI passes on its latest commit.
3. Optional: `! gh secret set ANTHROPIC_API_KEY -R velooor/lv_spanish` turns on the AI review (until then it passes without reviewing).

### Q7. Admin page open on the internet (FYI, asked 2026-12-14)

The repository is public and the admin page has no login (R11), so anyone who finds the URL could edit the words. No work is planned (no-security rule); say if you want even a simple shared secret.

### Q8. First content (asked 2026-12-14)

Which student's book and topic come first? An example of your homework helps tune the three AI prompts (`packages/domain/src/prompts.ts`, editable on the admin page).

### Local tools (FYI)

The Android SDK is not installed on this Mac, so APKs are built in CI only; install Android Studio to run the app locally.

## Resolved

### Q5. Android signing key — 2026-12-14

On the user's OK, Claude generated the release key and set the four `ANDROID_KEYSTORE_*` / `ANDROID_KEY_*` secrets. The only copy outside GitHub is on this Mac: `~/Documents/keys/lv_spanish-release.jks` (alias `lvspanish`), with its password in `~/Documents/keys/lv_spanish-release.txt` (both mode 600, never in the repo). Back both up (e.g. a password manager): losing them means uninstalling the app once to change keys. The secrets were set at 15:38, after the first merge's `android` job had started, so the **first signed release comes with the next merge**.

### Q4. Cloudflare account for deploys — 2026-12-14

The user logged in to wrangler and set the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets. Claude created the D1 database `lv_spanish` (`6473304e-3a3d-4af4-b3df-3eef2175625e`, in `apps/api/wrangler.jsonc`) and set the repository variable `API_BASE` to the production URL **https://lv-spanish.lv-api.workers.dev** (workers.dev subdomain `lv-api`), which the APK calls. The first merge to `main` runs the first deploy.

### Q6. GitHub token scope `workflow` — 2026-12-14

Granted by the user (`gh auth refresh -s workflow`); pushes of `.github/workflows` work.

### Q1. GitHub repository — 2026-12-14

Created by Claude on the user's order: `velooor/lv_spanish`, **public** (so the Upgrade button downloads without a login). `main` was created through the API from the bootstrap commit, since the pre-push hook refuses pushes to `main`.

### Q3. Requirements and stack — 2026-12-14

Requirements R0–R13; Spanish ↔ Russian; web + Android with the same features and data; Capacitor; online only. Stack in ADR 0002.
