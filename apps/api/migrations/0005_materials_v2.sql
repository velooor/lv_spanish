-- User, 2026-12-16 (docs/REQUIREMENTS.md R2, R3, R6):
-- 1. Every word gets a type (noun, verb, …) so a test's wrong options are of the same type. Words
--    stored before have none (NULL) until they are classified.
-- 2. One import JSON with words, grammar and verbs, one prompt and one schema replace the three
--    per-kind ones (removed on the user's request). Both are seeded again on read, as kind 'all'.
ALTER TABLE words ADD COLUMN type TEXT;
DELETE FROM prompts;
DELETE FROM schemas;
