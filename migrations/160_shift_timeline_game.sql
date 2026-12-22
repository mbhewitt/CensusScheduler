-- #967: the shift timeline practice game under Training. Progress uses
-- op_game_progress (migration 042). Getting every round right grants the
-- role; its training row has no code, so it can't be self-confirmed, and
-- nothing requires it yet.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000160, 'ShiftTimelineGame', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('Shift timeline practice', 2000160, NULL, '/training/shift-timeline')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), url = VALUES(url);
