-- #978: course content kept in the app instead of the repository. Loaded and
-- snapshotted with `yarn training:import` / `training:export`; the files in
-- client/public/training stay the fallback for anything not loaded.
-- Documents are stored exactly as the file is, so an export is byte-equal.
-- System-versioned (#620): every earlier version is kept.

-- public: index.json, courses/<slug>.json
CREATE TABLE IF NOT EXISTS op_training_docs (
  path VARCHAR(100) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- server only, never served: trainingAnswers.json (quiz answer keys)
CREATE TABLE IF NOT EXISTS op_training_keys (
  path VARCHAR(100) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- public: assets/<name>, guides/<name>. The bytes are on disk, at
-- <TRAINING_MEDIA_DIR>/<sha256><extension>, and are never overwritten.
CREATE TABLE IF NOT EXISTS op_training_media (
  path VARCHAR(190) NOT NULL,
  sha256 CHAR(64) NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;
