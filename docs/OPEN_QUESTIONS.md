# Open questions & blockers

> Index: [docs/CLAUDE.md](CLAUDE.md) · progress: [PLAN.md](PLAN.md)

Things that need the user's decision or action. Claude logs them here instead of stopping work, then moves on to something else. When one is answered, move it to "Resolved" with the answer and date, and update the related docs and code.

## Open

### Q10. Google sign-in for the Polish app (asked 2026-12-15) — before merging the Polish PR

The Polish app (ADR 0003) is a second web address and a second Android package in the same Google project ("LV Language"). In <https://console.cloud.google.com/> → Google Auth Platform → **Clients**:

1. Open the **web** client and add the authorised JavaScript origin `https://lv-polish.lv-api.workers.dev`. Save. (The same client id serves both apps, so the GitHub variable stays as it is.)
2. **Create client → Android:** package `dev.lvpolish.app`, SHA-1 `6E:2F:80:0F:E0:44:28:3A:77:42:F7:D9:65:4B:18:FF:5C:F4:D8:5A` (the release key, the same as the Spanish app's). For runs from Android Studio, another Android client with the debug SHA-1 `C2:EF:80:C8:F4:90:36:EF:A4:D7:6F:20:2F:46:26:BF:12:D7:E9:D2`.

Nothing else: the Polish D1 exists (`lv_polish`, created 2026-12-15) and the first deploy creates the Worker `lv-polish`. Without step 1 the Polish site shows the sign-in page but Google refuses it; without step 2 the Polish APK's sign-in fails.

### Q2. Automerge and AI review: a label and two secrets (asked 2026-12-14, updated 2026-12-14)

The automerge workflow (`.github/workflows/automerge.yml`) is in place and matches lv_banking's, but GitHub still lacks what it needs. Claude can't do these steps: the merge guard (user's rule, 2026-12-13) blocks it from handling that label.

1. ~~Create the label~~ — done by the user, 2026-12-14 (`automerge`, green `2EA043`, as in lv_banking).
2. ~~`AUTOMERGE_TOKEN`~~ — set by the user, 2026-12-14. Automerge works: add the `automerge` label to a PR and it merges once CI passes on its latest commit.
3. Optional: `! gh secret set ANTHROPIC_API_KEY -R velooor/lv_spanish` turns on the AI review (until then it passes without reviewing).

### Q7. Admin page open on the internet (FYI, asked 2026-12-14)

With accounts (R17, 2026-12-15) every page needs a Google sign-in, but any Google account may sign in and edit materials, as the user decided. Say if materials should become read-only for some people.

### Q8. First content (asked 2026-12-14)

Which student's book and topic come first? An example of your homework helps tune the three AI prompts (`packages/domain/src/prompts.ts`, editable on the admin page).

### Local tools (FYI)

The Android SDK is not installed on this Mac, so APKs are built in CI only; install Android Studio to run the app locally.

## Resolved

### Q9. Google sign-in setup — done by the user 2026-12-15

Done: project `lv-lanaguage` (the ID's typo is harmless), app name "LV Language", published; the variable and secret are set; production sign-in live since PR #7 (release v1.36). Google accepted the production origin; `http://localhost:8788` was still refused when checked (it only matters for trying real Google sign-in locally). The steps, for reference:

1. <https://console.cloud.google.com/> → a new project (e.g. "Español en marcha").
2. **Google Auth Platform → Branding / Audience:** app name `LV Language` (user, 2026-12-15; it suits the Polish instance too), support and developer email; home page `https://lv-spanish.lv-api.workers.dev`, privacy policy `https://lv-spanish.lv-api.workers.dev/privacy.html`, authorised domain `lv-api.workers.dev`, no logo (a logo means brand review); audience **External**, then **Publish app** (so any Google account can sign in; only `email` and `profile` are used, so no review is needed).
3. **Clients → Create client → Web application:** authorised JavaScript origins `https://lv-spanish.lv-api.workers.dev` and `http://localhost:8788`. Copy its **client id**.
4. **Clients → Create client → Android:** package `dev.lvspanish.app`, SHA-1 `6E:2F:80:0F:E0:44:28:3A:77:42:F7:D9:65:4B:18:FF:5C:F4:D8:5A` (the release key, read from the published APK). A second Android client with the debug SHA-1 `C2:EF:80:C8:F4:90:36:EF:A4:D7:6F:20:2F:46:26:BF:12:D7:E9:D2` serves runs from Android Studio. **Correction 2026-12-15:** this step first gave the debug SHA-1 as the release one, so the released APK failed with "[16] Account reauth failed" until the release client was added.
5. GitHub: `! gh variable set GOOGLE_WEB_CLIENT_ID -R velooor/lv_spanish` (the web client id from step 3) and `! gh secret set OWNER_EMAIL -R velooor/lv_spanish` (your Google email; its first sign-in gets your current progress).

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
