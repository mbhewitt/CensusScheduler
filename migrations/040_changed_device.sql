-- Roadmap item 9 (Mew 2026-11-29, 9.2 "yes"): every version of a shift signup
-- / check-in records which tablet made the change: its number (C-07) when it
-- was provisioned with one, else its random id; NULL off a tablet. Set on
-- every write (lib/actor.ts actorDevice), so a version never inherits it.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_volunteer_shifts
  ADD COLUMN IF NOT EXISTS changed_device VARCHAR(32) NULL AFTER changed_by;
