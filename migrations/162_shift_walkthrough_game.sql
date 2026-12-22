-- #969: the whole-shift walk-through under Training. Progress uses
-- op_game_progress (migration 042). Getting every stop right grants the role;
-- its training row has no code, so it can't be self-confirmed, and nothing
-- requires it yet.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000162, 'ShiftWalkthroughGame', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('Walk through a sampling shift', 2000162, NULL, '/training/shift-walkthrough')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), url = VALUES(url);
