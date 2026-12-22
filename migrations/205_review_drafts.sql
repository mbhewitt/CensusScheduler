-- UX-08: a shift review being typed, kept for its author so a sign-out or a
-- stray tap doesn't lose it. Deliberately NOT system versioned: half-written
-- notes about a person are deleted once the review is saved or thrown away,
-- and expire after 7 days.
CREATE TABLE IF NOT EXISTS op_review_drafts (
  author_id BIGINT NOT NULL,
  shiftboard_id BIGINT NOT NULL,
  time_position_id INT NOT NULL,
  notes TEXT NOT NULL,
  rating TINYINT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (author_id, shiftboard_id, time_position_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
