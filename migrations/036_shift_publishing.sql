-- Publishing windows (Mew 2026-11-29, option A): op_shift_release rows become
-- dated windows on one Publishing page. A window covers every on-playa shift
-- on or after embargo_from (shift_name_id NULL, as before) or one shift type
-- (any type, off-playa included). Before release_at and from close_at on,
-- volunteers can't see or sign up for those shifts ("shift closes it is
-- hidden"); admins still can.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_shift_release
  ADD COLUMN IF NOT EXISTS shift_name_id BIGINT NULL AFTER embargo_from,
  ADD COLUMN IF NOT EXISTS close_at DATETIME NULL AFTER release_at;
