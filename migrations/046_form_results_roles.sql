-- #940 R1 (Mew 2026-11-30): who sees a form's results, as a list of roles
-- (cascading roles count). FormEditors always do. NULL / [] = FormEditors only.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_forms
  ADD COLUMN IF NOT EXISTS results_role_ids JSON NULL AFTER hidden_role_ids;
