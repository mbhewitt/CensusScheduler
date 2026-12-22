-- #911 (Mew 2026-11-29): the Random Sampling practice game under Training.
-- Progress is saved to the account (one row per module, the whole game state
-- as JSON so pause/resume picks up the same lane, interval and clicker).
-- Finishing a module grants its role, and each role has a training row with
-- no code (so it can't be self-confirmed), ready to be required on the
-- Random Sampler positions later.
CREATE TABLE IF NOT EXISTS op_game_progress (
  shiftboard_id BIGINT NOT NULL,
  module VARCHAR(16) NOT NULL,
  state JSON NOT NULL,
  completed_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (shiftboard_id, module)
);

SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000048, 'SamplingGameGate', 1, 'system'),
  (2000049, 'SamplingGameAirport', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

INSERT INTO op_trainings (training_name, role_id, code, url) VALUES
  ('Sampling Game: Gate', 2000048, NULL, '/training/sampling-game'),
  ('Sampling Game: Airport', 2000049, NULL, '/training/sampling-game')
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), url = VALUES(url);
