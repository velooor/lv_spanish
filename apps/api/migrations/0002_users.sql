-- docs/ARCHITECTURE.md § Database, R17 (user, 2026-12-15): accounts with Google sign-in.
-- Progress and answers become per user; materials stay shared. Everything learned before this
-- migration belongs to user 1, the owner: the first sign-in with OWNER_EMAIL takes that row.

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  google_sub TEXT UNIQUE,
  email TEXT UNIQUE,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- The owner, not yet signed in (google_sub and email are filled on the claim).
INSERT INTO users (id, google_sub, email, name) VALUES (1, NULL, NULL, NULL);

-- Our own long-lived sessions; only the SHA-256 of the token is kept.
CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX auth_sessions_user ON auth_sessions(user_id);

-- progress gets user_id in its key: SQLite cannot change a primary key, so the table is rebuilt.
CREATE TABLE progress_new (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  direction TEXT NOT NULL,
  box INTEGER NOT NULL,
  due_on TEXT NOT NULL,
  lapses INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  wrong INTEGER NOT NULL,
  last_seen TEXT NOT NULL,
  PRIMARY KEY (user_id, kind, item_id, direction)
);
INSERT INTO progress_new (user_id, kind, item_id, direction, box, due_on, lapses, correct, wrong, last_seen)
  SELECT 1, kind, item_id, direction, box, due_on, lapses, correct, wrong, last_seen FROM progress;
DROP TABLE progress;
ALTER TABLE progress_new RENAME TO progress;

ALTER TABLE answers ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1;
DROP INDEX answers_day;
CREATE INDEX answers_user_day ON answers(user_id, answered_on);
