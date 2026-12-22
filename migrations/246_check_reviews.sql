-- #439 / #616: the coordinator's note that she has looked at a flagged sign-up.
-- The mark holds only while the flag says the same thing (`detail`): if the
-- arrival date or the shifts change, it comes back. Who and when are the row
-- history (changed_by + system versioning).
CREATE TABLE IF NOT EXISTS op_check_reviews (
  shiftboard_id BIGINT NOT NULL,
  rule VARCHAR(32) NOT NULL,
  detail TEXT NOT NULL,
  note VARCHAR(500) NOT NULL DEFAULT '',
  reviewed BOOLEAN NOT NULL DEFAULT TRUE,
  changed_by BIGINT NULL,
  PRIMARY KEY (shiftboard_id, rule)
) WITH SYSTEM VERSIONING;
