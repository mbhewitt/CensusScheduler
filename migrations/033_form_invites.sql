-- #844 / #845 / #846: invite-only forms. Inviting = giving the invite role
-- (Mew 2026-11-29, same idea as the #848 exclusions): only holders of
-- invite_role_id see the form; holders of hidden_role_id (e.g. NoCamping)
-- never do. NULL = no limit.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_forms ADD COLUMN IF NOT EXISTS invite_role_id BIGINT NULL AFTER closes_at;
ALTER TABLE op_forms ADD COLUMN IF NOT EXISTS hidden_role_id BIGINT NULL AFTER invite_role_id;
