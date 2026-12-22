-- #597: op_roles.display controlled two unrelated things. It stays "shown on
-- account pages"; position_setup is "offered in shift position setup". Existing
-- roles copy display, so nothing changes on day one. Re-running is a no-op.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_roles ADD COLUMN IF NOT EXISTS position_setup BOOLEAN NULL;
UPDATE op_roles SET position_setup = COALESCE(display, TRUE) WHERE position_setup IS NULL;
ALTER TABLE op_roles MODIFY COLUMN position_setup BOOLEAN NOT NULL DEFAULT TRUE;
