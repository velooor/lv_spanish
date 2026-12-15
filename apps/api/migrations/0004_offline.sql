-- docs/ARCHITECTURE.md § Offline, R20 (user, 2026-12-15): the Android app studies offline from a copy
-- of the data and syncs. materials_version changes with every change to the materials, so the app
-- downloads them only when they changed; answer_batches makes a resent batch of answers count once.
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
INSERT INTO meta (key, value) VALUES ('materials_version', 1);

CREATE TABLE answer_batches (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, id)
);

CREATE TRIGGER topics_insert_bumps AFTER INSERT ON topics BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER topics_update_bumps AFTER UPDATE ON topics BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER topics_delete_bumps AFTER DELETE ON topics BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER words_insert_bumps AFTER INSERT ON words BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER words_update_bumps AFTER UPDATE ON words BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER words_delete_bumps AFTER DELETE ON words BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER grammar_items_insert_bumps AFTER INSERT ON grammar_items BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER grammar_items_update_bumps AFTER UPDATE ON grammar_items BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER grammar_items_delete_bumps AFTER DELETE ON grammar_items BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER verbs_insert_bumps AFTER INSERT ON verbs BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER verbs_update_bumps AFTER UPDATE ON verbs BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
CREATE TRIGGER verbs_delete_bumps AFTER DELETE ON verbs BEGIN
  UPDATE meta SET value = value + 1 WHERE key = 'materials_version';
END;
