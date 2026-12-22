-- #967: the Spot the error game under Training. Progress uses
-- op_game_progress (migration 042). Catching every kind of mistake grants
-- the role; its training row has no code, so it can't be self-confirmed,
-- and nothing requires it yet.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000155, 'SpotTheErrorGame', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('Spot the error: sampling forms', 2000155, NULL, '/training/spot-the-error')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), url = VALUES(url);
