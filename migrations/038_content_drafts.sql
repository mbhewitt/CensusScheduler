-- #795 item 4a (Mew 2026-11-29): copy is saved as a draft and goes live only
-- when someone publishes it; the live version stays in place until then.
-- A draft row: is_draft = TRUE, valid_to NULL while it's the open draft.
-- Saving again closes the old draft row (kept in history). Publishing flips
-- the draft row to published (valid_from = publish time, published_by = who)
-- and closes the old live row. Discarding closes the draft row.
ALTER TABLE op_content
  ADD COLUMN IF NOT EXISTS is_draft BOOLEAN NOT NULL DEFAULT FALSE AFTER html,
  ADD COLUMN IF NOT EXISTS published_by BIGINT NULL AFTER changed_by;

-- ContentEditor: edits and publishes app copy and email text alongside
-- SuperAdmin (Mew 2026-11-29).
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000047, 'ContentEditor', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);
