-- #880 (Mew 2026-11-29: "drop"): op_shift_category.description was deprecated
-- in #881. Nothing reads or writes it: app, ETL, e2e seed, reports, Dust feed
-- checked. On-playa dumps are whole-table, so they follow automatically.
-- Dropping a column on a system-versioned table (#620) needs KEEP, and its
-- old values leave the row history too.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_shift_category DROP COLUMN IF EXISTS description;
