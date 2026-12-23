-- Spaced training refresher (#954): a two-minute mixed quiz that shows up on
-- the checklist weeks after a course and again before the event. One row per
-- refresher done. Recorded only: nothing is awarded for it.
CREATE TABLE IF NOT EXISTS op_training_refresher (
  shiftboard_id INT NOT NULL,
  done_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (shiftboard_id, done_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_bin;
