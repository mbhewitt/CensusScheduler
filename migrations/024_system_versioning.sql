-- #620: MariaDB system versioning on the app's record tables. The database
-- keeps every old version of every row, from every writer (app, Pumpkin, ETL,
-- hand SQL), with invisible ROW_START / ROW_END columns (TIMESTAMP(6), UTC).
-- Current rows read exactly as before; history via
--   SELECT ... FROM op_x FOR SYSTEM_TIME ALL            -- every version
--   SELECT ... FROM op_x FOR SYSTEM_TIME AS OF '2026-08-25 12:00'
-- Triggers were the other option; RDS refuses them without SUPER.
--
-- !! Any later ALTER TABLE on these tables must first run
--      SET @@system_versioning_alter_history = KEEP;
--    or MariaDB refuses it ("not allowed for system-versioned table").
--
-- Not versioned: op_content (its own SCD2), op_email_queue (a queue),
-- op_provision_tokens (secrets), op_shift_lead_nudge / op_messages (logs),
-- op_doodles, op_plan_* (planning app).
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_dates ADD SYSTEM VERSIONING;
ALTER TABLE op_position_trainings ADD SYSTEM VERSIONING;
ALTER TABLE op_position_type ADD SYSTEM VERSIONING;
ALTER TABLE op_qr_codes ADD SYSTEM VERSIONING;
ALTER TABLE op_role_grant_roster ADD SYSTEM VERSIONING;
ALTER TABLE op_roles ADD SYSTEM VERSIONING;
ALTER TABLE op_sap_offbook ADD SYSTEM VERSIONING;
ALTER TABLE op_saps ADD SYSTEM VERSIONING;
ALTER TABLE op_shift_category ADD SYSTEM VERSIONING;
ALTER TABLE op_shift_name ADD SYSTEM VERSIONING;
ALTER TABLE op_shift_position ADD SYSTEM VERSIONING;
ALTER TABLE op_shift_release ADD SYSTEM VERSIONING;
ALTER TABLE op_shift_time_position ADD SYSTEM VERSIONING;
ALTER TABLE op_shift_times ADD SYSTEM VERSIONING;
ALTER TABLE op_trainings ADD SYSTEM VERSIONING;
ALTER TABLE op_volunteer_roles ADD SYSTEM VERSIONING;
ALTER TABLE op_volunteer_shifts ADD SYSTEM VERSIONING;
ALTER TABLE op_volunteers ADD SYSTEM VERSIONING;
