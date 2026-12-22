-- #968: the published Census stat a volunteer picked for the badge on their
-- page. An id from client/src/lib/censusStats.ts; NULL = none.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_volunteers ADD COLUMN IF NOT EXISTS favorite_stat VARCHAR(40) NULL;
