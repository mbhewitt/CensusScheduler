-- #954: training read one page at a time, in order (like Hive). One row per
-- volunteer per page read; quizzes count once passed (op_training_quiz_pass).
-- "Record my completion" needs every page read and every quiz passed.
CREATE TABLE IF NOT EXISTS op_training_progress (
  shiftboard_id INT NOT NULL,
  course VARCHAR(64) NOT NULL,
  page_id INT NOT NULL,
  read_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (shiftboard_id, course, page_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_bin;
