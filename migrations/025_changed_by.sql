-- #620 part 2: who made each change. The app stamps changed_by (the signed-in
-- volunteer's shiftboard_id) on every write to these system-versioned tables
-- (024), so each row version in history records who. NULL = system (crons,
-- ETL, Okta login sync, guest tablets). e2e/helpers/actorGuard.ts fails the
-- suite if an app write forgets it.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_dates ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_position_trainings ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_position_type ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_qr_codes ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_role_grant_roster ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_roles ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_sap_offbook ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_saps ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_shift_category ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_shift_name ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_shift_position ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_shift_release ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_shift_time_position ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_shift_times ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_trainings ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_volunteer_roles ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_volunteer_shifts ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
ALTER TABLE op_volunteers ADD COLUMN IF NOT EXISTS changed_by BIGINT NULL;
