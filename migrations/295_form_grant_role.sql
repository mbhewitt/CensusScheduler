-- Mew 2026-12-31: a form can give a role to whoever submits it, so signing the
-- Behavioral Standards is a standard form. NULL = gives nothing.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_forms
  ADD COLUMN IF NOT EXISTS grant_role_id BIGINT NULL AFTER results_role_ids;
