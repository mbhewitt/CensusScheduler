-- #844 (Mew 2026-11-29): a form can be for several invite roles and hidden
-- from several roles. JSON arrays of role ids replace the single columns
-- from 033 (unused on prod: no form had a role set). NULL / [] = no limit.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_forms
  ADD COLUMN IF NOT EXISTS invite_role_ids JSON NULL AFTER closes_at,
  ADD COLUMN IF NOT EXISTS hidden_role_ids JSON NULL AFTER invite_role_ids;
UPDATE op_forms SET
  invite_role_ids = IF(invite_role_id IS NULL, NULL, JSON_ARRAY(invite_role_id)),
  hidden_role_ids = IF(hidden_role_id IS NULL, NULL, JSON_ARRAY(hidden_role_id)),
  changed_by = -9
WHERE invite_role_id IS NOT NULL OR hidden_role_id IS NOT NULL;
ALTER TABLE op_forms DROP COLUMN IF EXISTS invite_role_id, DROP COLUMN IF EXISTS hidden_role_id;
