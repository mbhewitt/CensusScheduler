-- #798: a volunteer's private calendar link. Only the SHA-256 of the link's
-- key is stored; NULL means no link. A column (not a table) so it follows the
-- account when its id is changed or it is deleted.
SET @@system_versioning_alter_history = KEEP;

ALTER TABLE op_volunteers
  ADD COLUMN IF NOT EXISTS calendar_token_hash CHAR(64) DEFAULT NULL,
  ADD INDEX IF NOT EXISTS idx_volunteers_calendar_token (calendar_token_hash);
