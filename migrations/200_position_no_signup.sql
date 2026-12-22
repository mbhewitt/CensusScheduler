-- #807 section 3: a position nobody signs up for; the system (or an Admin)
-- puts people in it. "Needs a role" is already op_position_type.role_id.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_position_type
  ADD COLUMN IF NOT EXISTS no_signup BOOLEAN NOT NULL DEFAULT FALSE;
