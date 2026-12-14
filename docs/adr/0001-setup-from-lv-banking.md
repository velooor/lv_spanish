# ADR 0001 — Working setup carried over from lv_banking, without security

Date: 2026-12-14 · Status: accepted

## Context

The user starts a second personal project, an app for learning Spanish, and wants the same way of working as in lv_banking: the CLAUDE tree, docs as memory, the remember rule, push and pull request rules, CI with an AI review, automerge, and the Claude hooks. Security is not needed: it is a learning app (user, 2026-12-14). The requirements come later, in a new session.

## Decision

- Copy lv_banking's rules, docs structure, hooks and CI, adapted to a project with no app code yet.
- Leave out everything that exists for security or privacy: the git guard (secrets, PESEL, IBAN, emails, name denylist), auth, security headers, the privacy rules in tests and logs, the production-database safeguards and the deny list for secret files.
- Leave out what belongs to lv_banking's stack until the requirements choose one: the Android sync hook, e2e, the Android build, deploy and APK release jobs, and the local preview.
- Use a standard (SHA-1) git repository and `actions/checkout`; lv_banking's SHA-256 checkout was a workaround for its repository format.

## Consequences

- The pipeline today is `check` + `ai-review`; the app's stages join when the stack is chosen (PLAN Phase 1).
- The Stop hook stages new files without a guard; `.gitignore` alone decides what stays local.
- Adding security later is a user decision, recorded in `WORKFLOW.md` § Precedence.
