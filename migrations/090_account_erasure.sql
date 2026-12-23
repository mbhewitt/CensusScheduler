-- #209: account erasure (lib/eraseVolunteer.ts).
SET @@system_versioning_alter_history = KEEP;

-- set on the nameless stand-in that keeps an erased account's finished shifts
ALTER TABLE op_volunteers
  ADD COLUMN IF NOT EXISTS erased_at TIMESTAMP NULL DEFAULT NULL;

-- ids that were erased: a session still signed in as one is refused until
-- somebody signs in again and gets a new account. The id and time, no more.
CREATE TABLE IF NOT EXISTS op_account_erasures (
  shiftboard_id BIGINT NOT NULL PRIMARY KEY,
  erased_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
