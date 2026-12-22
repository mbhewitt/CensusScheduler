-- #959: the DataBeast walk-through practice game under Training. Progress uses
-- op_game_progress (migration 042). Getting every part right grants the role;
-- its training row has no code, so it can't be self-confirmed, and nothing
-- requires it yet.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000249, 'DataBeastTourGame', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('DataBeast walk-through', 2000249, NULL, '/training/databeast-tour')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), url = VALUES(url);
