-- Permanent record of every Census signup (#759, roadmap item 2, Mew
-- 2026-11-29). One row per volunteer per shift, denormalized on purpose so it
-- stays true after the op_ tables roll over. An archive: a burn year is loaded
-- once it is finalized (etl/shift_history.py); the app only reads it.
-- Values are stored as recorded at the time; renames are a display concern.
CREATE TABLE IF NOT EXISTS op_shift_history (
  history_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  -- legacy = old Census shiftboard2 (a Shiftboard signup, source_id = its
  -- signup id); app = an app row with no Shiftboard signup (time_position_id).
  -- Ids are reused every year, so burn_year is part of the key.
  source ENUM('legacy', 'app') NOT NULL,
  source_id BIGINT NOT NULL,
  burn_year SMALLINT NOT NULL, -- after Labor Day + 7 counts toward next burn
  shiftboard_id BIGINT NOT NULL,
  world_name VARCHAR(200) NULL,
  playa_name VARCHAR(200) NULL,
  name_is_current BOOLEAN NOT NULL DEFAULT FALSE, -- name from today's profile
  date DATE NOT NULL,
  day_name VARCHAR(32) NULL, -- PreFri, BurnSat, ... (on-playa days)
  start_time DATETIME NOT NULL, -- playa-local
  end_time DATETIME NULL,
  hours DECIMAL(5, 2) NOT NULL DEFAULT 0,
  department VARCHAR(64) NULL,
  shift_category VARCHAR(128) NULL,
  shift_name VARCHAR(128) NOT NULL,
  alias VARCHAR(128) NULL, -- Shiftboard subject / app position alias
  position VARCHAR(128) NULL,
  -- shifts whose positions belong together: event_code (legacy) or
  -- shift_instance (app) as recorded, and the derived group key
  instance VARCHAR(100) NULL,
  shift_key VARCHAR(255) NOT NULL,
  is_lead BOOLEAN NOT NULL DEFAULT FALSE,
  is_critical BOOLEAN NOT NULL DEFAULT FALSE,
  is_core BOOLEAN NOT NULL DEFAULT FALSE,
  off_playa BOOLEAN NOT NULL DEFAULT FALSE,
  csp DECIMAL(5, 2) NOT NULL DEFAULT 0,
  canceled BOOLEAN NOT NULL DEFAULT FALSE,
  checked_in BOOLEAN NOT NULL,
  raw_score TINYINT NULL,
  score_scale ENUM('legacy0-10', 'app1-5') NULL,
  score TINYINT NULL, -- 2..4, both scales mapped together
  review_notes TEXT NULL,
  details TEXT NULL, -- what the volunteer saw about the shift and position
  is_placeholder BOOLEAN NOT NULL DEFAULT FALSE,
  category_guessed BOOLEAN NOT NULL DEFAULT FALSE,
  signed_up_at DATETIME NULL,
  -- on-playa account's made-up id, when linked to the real shiftboard_id
  linked_from_id BIGINT NULL,
  archived_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_signup (source, burn_year, source_id, shiftboard_id),
  KEY idx_volunteer (shiftboard_id, start_time),
  KEY idx_year (burn_year),
  KEY idx_shift (shift_key)
);

-- Per shift time and burn year (Mew 2026-11-29): how full it was and how it
-- went. Unfilled slots live only here.
CREATE TABLE IF NOT EXISTS op_shift_time_stats (
  burn_year SMALLINT NOT NULL,
  shift_key VARCHAR(255) NOT NULL,
  date DATE NOT NULL,
  start_time DATETIME NOT NULL,
  end_time DATETIME NULL,
  shift_name VARCHAR(128) NOT NULL,
  department VARCHAR(64) NULL,
  slots INT NOT NULL,
  filled INT NOT NULL,
  unfilled INT NOT NULL,
  checked_in INT NOT NULL,
  not_checked_in INT NOT NULL,
  reviewed INT NOT NULL,
  PRIMARY KEY (burn_year, shift_key)
);
