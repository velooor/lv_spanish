-- docs/ARCHITECTURE.md § Accounts, R19 (user, 2026-12-15): only admins change the materials.
-- The owner (OWNER_EMAIL, a Worker secret) is always an admin and is not stored here; admins add
-- and remove the others by email, which may sign in later.
CREATE TABLE admins (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
