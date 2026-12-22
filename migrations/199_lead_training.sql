-- #807 section 2: holding a lead position that links to a trainee position
-- keeps you signed up for that training. excused marks a training someone was
-- deliberately taken off, so it is not added back.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_position_type
  ADD COLUMN IF NOT EXISTS enroll_position_id BIGINT NULL;
ALTER TABLE op_volunteer_shifts
  ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE;
