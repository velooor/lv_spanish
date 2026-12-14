-- docs/ARCHITECTURE.md § Database. Plain SQLite: runs on D1 and on node:sqlite in tests.
CREATE TABLE topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE words (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  es TEXT NOT NULL,
  ru TEXT NOT NULL,
  note TEXT,
  topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (es, ru)
);
CREATE INDEX words_topic ON words(topic_id);

CREATE TABLE grammar_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
  sentence TEXT NOT NULL,
  answer TEXT NOT NULL,
  options TEXT NOT NULL,
  hint TEXT,
  explanation TEXT,
  UNIQUE (sentence, answer)
);
CREATE INDEX grammar_topic ON grammar_items(topic_id);

CREATE TABLE verbs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
  infinitive TEXT NOT NULL,
  ru TEXT NOT NULL,
  tense TEXT NOT NULL,
  forms TEXT NOT NULL,
  UNIQUE (infinitive, tense)
);
CREATE INDEX verbs_topic ON verbs(topic_id);

CREATE TABLE progress (
  kind TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  direction TEXT NOT NULL,
  box INTEGER NOT NULL,
  due_on TEXT NOT NULL,
  lapses INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  wrong INTEGER NOT NULL,
  last_seen TEXT NOT NULL,
  PRIMARY KEY (kind, item_id, direction)
);

CREATE TABLE answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  direction TEXT NOT NULL,
  correct INTEGER NOT NULL,
  answered_on TEXT NOT NULL
);
CREATE INDEX answers_day ON answers(answered_on);

CREATE TABLE prompts (
  kind TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE schemas (
  kind TEXT PRIMARY KEY,
  json TEXT NOT NULL
);
