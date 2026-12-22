-- Returning volunteers (#954, sprint variant "test out"): someone who finished
-- a course in an earlier year can pass a mixed quiz instead of rereading it.
-- One row per attempt. Recorded only: nothing is awarded for it.
CREATE TABLE IF NOT EXISTS op_training_testout (
  id INT NOT NULL AUTO_INCREMENT,
  shiftboard_id INT NOT NULL,
  course VARCHAR(64) NOT NULL,
  correct INT NOT NULL,
  total INT NOT NULL,
  passed BOOLEAN NOT NULL,
  taken_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY op_training_testout_who (shiftboard_id, course)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_bin;
