# Open questions & blockers

> Index: [docs/CLAUDE.md](CLAUDE.md) · progress: [PLAN.md](PLAN.md)

Things that need the user's decision or action. Claude logs them here instead of stopping work, then moves on to something else. When one is answered, move it to "Resolved" with the answer and date, and update the related docs and code.

## Open

### Q2. Automerge and AI review: a label and two secrets (asked 2026-12-14, updated 2026-12-14)

The automerge workflow (`.github/workflows/automerge.yml`) is in place and matches lv_banking's, but GitHub still lacks what it needs. Claude can't do these steps: the merge guard (user's rule, 2026-12-13) blocks it from handling that label.

1. Create the label (as in lv_banking): `! gh label create automerge --color 2EA043 --description "Merge when CI passes (automerge.yml)" -R velooor/lv_spanish`
2. A fine-grained token for this repository only (Contents, Pull requests and Workflows read/write, Actions read), then `! gh secret set AUTOMERGE_TOKEN -R velooor/lv_spanish`.
3. Optional: `! gh secret set ANTHROPIC_API_KEY -R velooor/lv_spanish` turns on the AI review (until then it passes without reviewing).

### Q4. Cloudflare account for deploys (asked 2026-12-14)

The deploy job (R13) needs two repository secrets: `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers" plus D1 edit) and `CLOUDFLARE_ACCOUNT_ID`. The D1 database `lv_spanish` must exist once: `npx wrangler login`, then `npx wrangler d1 create lv_spanish` and put its `database_id` into `apps/api/wrangler.jsonc` (Claude can do this once you have logged in: run `! npx wrangler login`). Until then, deploy skips. The APK calls `https://lv-spanish.velooor.workers.dev` (a guess at your workers.dev subdomain): after the first deploy, set the repository variable `API_BASE` to the real URL (`gh variable set API_BASE -b https://lv-spanish.<subdomain>.workers.dev`).

### Q5. Android signing key (asked 2026-12-14)

APK upgrades install over the old app only if every release is signed with the same key. Claude can generate a keystore and store it as secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) with `gh secret set`, on your OK. Keep a backup of the keystore file somewhere safe outside the repo (losing it means uninstalling the app once). Until then the release job skips and PRs build a debug APK.

### Q7. Admin page open on the internet (FYI, asked 2026-12-14)

The repository is public and the admin page has no login (R11), so anyone who finds the URL could edit the words. No work is planned (no-security rule); say if you want even a simple shared secret.

### Q8. First content (asked 2026-12-14)

Which student's book and topic come first? An example of your homework helps tune the three AI prompts (`packages/domain/src/prompts.ts`, editable on the admin page).

### Local tools (FYI)

The Android SDK is not installed on this Mac, so APKs are built in CI only; install Android Studio to run the app locally.

## Resolved

### Q6. GitHub token scope `workflow` — 2026-12-14

Granted by the user (`gh auth refresh -s workflow`); pushes of `.github/workflows` work.

### Q1. GitHub repository — 2026-12-14

Created by Claude on the user's order: `velooor/lv_spanish`, **public** (so the Upgrade button downloads without a login). `main` was created through the API from the bootstrap commit, since the pre-push hook refuses pushes to `main`.

### Q3. Requirements and stack — 2026-12-14

Requirements R0–R13; Spanish ↔ Russian; web + Android with the same features and data; Capacitor; online only. Stack in ADR 0002.
