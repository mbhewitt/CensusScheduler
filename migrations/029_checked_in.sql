-- #840 (Mew 2026-11-29): replace the noshow string with checked_in.
-- Two states (Mew: "marked not checked in and nothing recorded are
-- functionally the same"): 0 = not checked in (default), 1 = checked in.
-- TINYINT rather than BOOLEAN-only semantics so new states can be added later
-- without a migration. noshow '' -> 1; 'Yes' / 'X' / NULL -> 0. noshow is
-- dropped here, no expand/contract (Mew: no). Row history (#620) began
-- 2026-11-28, so dropping noshow loses at most a day of off-season check-in
-- history; versions from before this migration read checked_in = 0.
--
-- Also op_shift_name.default_checked_in (Mew 3.7): shift types like art and
-- tech support where signing up means you did it; new signups start checked
-- in and a lead can uncheck them.
SET @@system_versioning_alter_history = KEEP;

ALTER TABLE op_volunteer_shifts
  ADD COLUMN IF NOT EXISTS checked_in TINYINT NOT NULL DEFAULT 0 AFTER shiftboard_shift_id;
UPDATE op_volunteer_shifts SET checked_in = 1, changed_by = -9 WHERE noshow = '';
ALTER TABLE op_volunteer_shifts DROP COLUMN IF EXISTS noshow;

ALTER TABLE op_shift_name
  ADD COLUMN IF NOT EXISTS default_checked_in TINYINT(1) NOT NULL DEFAULT 0 AFTER core;
