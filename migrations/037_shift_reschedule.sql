-- Item 5 (#731, Mew 2026-09-05 / 2026-11-29): editing a shift from its page.
-- A reschedule (date or start/end changed) stamps rescheduled_at; the people
-- on it are emailed and may drop it without penalty, and not checking in to a
-- rescheduled shift costs nothing in the involvement score (#771) — carried
-- into the permanent record as op_shift_history.penalty_exempt.
-- #466: shift_instance was unique across ALL types, but the editor only checks
-- the type being edited, so a name another type already used failed to save.
-- Unique per type instead.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_shift_times
  ADD COLUMN IF NOT EXISTS rescheduled_at DATETIME NULL AFTER canceled,
  DROP INDEX IF EXISTS shift_instance,
  ADD UNIQUE KEY IF NOT EXISTS uq_type_instance (shift_name_id, shift_instance);
ALTER TABLE op_shift_history
  ADD COLUMN IF NOT EXISTS penalty_exempt BOOLEAN NOT NULL DEFAULT FALSE AFTER checked_in;
