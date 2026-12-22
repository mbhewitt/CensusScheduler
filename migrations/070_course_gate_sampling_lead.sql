-- #956: the Gate Sampling Shift Lead course is in the app (from the 2026 shift lead
-- guide). Completion role + training row, so "Record my completion" works.
-- Which positions require it (op_position_trainings) is not set here.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000070, 'TrainingGateSamplingLeadComplete', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('Gate Sampling Shift Lead', 2000070, 'GSLD7', '/training/gate-sampling-lead')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), code = VALUES(code), url = VALUES(url);
