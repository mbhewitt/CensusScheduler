-- #959 (Mew 2026-12-04): the end of shift practice game under Training:
-- hand off the clicker number and put the folded forms in order. Progress
-- uses op_game_progress (migration 042). Getting every task right grants the
-- role; its training row has no code, so it can't be self-confirmed, and
-- nothing requires it yet.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000159, 'EndOfShiftGame', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('End of shift practice', 2000159, NULL, '/training/end-of-shift')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), url = VALUES(url);
