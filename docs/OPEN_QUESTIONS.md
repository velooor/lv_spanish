# Open questions & blockers

Things that need the user's decision or action. Claude logs them here instead of stopping work, then moves on to something else. When one is answered, move it to "Resolved" with the answer and date, and update the related docs and code.

## Open

### Q1. GitHub repository (asked 2026-12-14)

Create a private GitHub repository for `lv_spanish` and push `main` (`git remote add origin …`, `git push -u origin main`). CI, the AI review and automerge start working once it exists. Claude can do it with `gh repo create` on the user's order.

### Q2. Repository secrets (asked 2026-12-14)

Optional: `ANTHROPIC_API_KEY` turns on the AI review job; `AUTOMERGE_TOKEN` (fine-grained: Contents, Pull requests and Workflows read/write, Actions read) turns on automerge. Without them both jobs pass without doing anything.

### Q3. Requirements and stack (asked 2026-12-14)

The app's requirements, and from them the stack: web only, or web plus an Android app (Capacitor, as in lv_banking); whether it needs a server and storage.

## Resolved

None yet.
