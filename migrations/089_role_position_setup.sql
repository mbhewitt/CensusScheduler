-- #597: op_roles.display controlled two unrelated things. It stays "shown on
-- account pages"; position_setup is "offered in shift position setup". Existing
-- roles copy display, so nothing changes on day one. Re-running is a no-op.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_roles ADD COLUMN IF NOT EXISTS position_setup BOOLEAN NULL;
UPDATE op_roles SET position_setup = COALESCE(display, TRUE) WHERE position_setup IS NULL;
-- nullable like display: NOT NULL fails on the NULLs now in the row history
ALTER TABLE op_roles ALTER COLUMN position_setup SET DEFAULT TRUE;
