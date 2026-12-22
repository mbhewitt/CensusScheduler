-- #959 (Mew 2026-12-04): the Traffic Tamer practice game under Training, a
-- module beside the sampling game's Gate and Airport. Progress uses
-- op_game_progress (migration 042). Getting every situation right grants the
-- role; its training row has no code, so it can't be self-confirmed, and
-- nothing requires it yet.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000158, 'TrafficTamerGame', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('Traffic Tamer practice', 2000158, NULL, '/training/traffic-tamer')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), url = VALUES(url);
