-- #435: one person, several Shiftboard ids. A row says "secondary is the same
-- person as primary", confirmed by an admin; nothing is matched automatically.
-- Live rows (shifts, roles, ...) are moved to the primary when linking. The
-- shift archive keeps the id it was recorded under, and readers join this
-- table, so an ETL reload can't split it again. Idempotent.
CREATE TABLE IF NOT EXISTS op_volunteer_aliases (
  secondary_shiftboard_id BIGINT NOT NULL,
  primary_shiftboard_id BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  changed_by BIGINT NULL,
  PRIMARY KEY (secondary_shiftboard_id),
  KEY ix_alias_primary (primary_shiftboard_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;
