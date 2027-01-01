-- Mailing list checkboxes in "Get more involved with Census" (Mew 2026-12-31).
-- One row per account per Google list. `wants` is the person's tick. `on_list`
-- is whether they were on the real list at the last sync. Comparing the two
-- tells "ticked here" from "joined or left through Google", so someone who
-- unsubscribes from an email is never added again.
CREATE TABLE IF NOT EXISTS op_mailing_list (
  shiftboard_id INT NOT NULL,
  list VARCHAR(20) NOT NULL,
  wants TINYINT(1) NOT NULL DEFAULT 0,
  on_list TINYINT(1) NOT NULL DEFAULT 0,
  changed_by INT NULL,
  PRIMARY KEY (shiftboard_id, list)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_bin
WITH SYSTEM VERSIONING;
