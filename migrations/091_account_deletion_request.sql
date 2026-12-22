-- #209: a volunteer's pending request to have their account deleted.
SET @@system_versioning_alter_history = KEEP;

ALTER TABLE op_volunteers
  ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMP NULL DEFAULT NULL;
