-- Editable app copy (#795 / #873). SCD2 like sb_pinfo: one row per saved
-- version, valid_to NULL = the current version. Times are Pacific wall clock.
-- changed_by = the saving SuperAdmin's shiftboard_id. Revert = saving an old
-- version's html as a new version, so history is never rewritten.
CREATE TABLE IF NOT EXISTS op_content (
  id INT NOT NULL AUTO_INCREMENT,
  slug VARCHAR(100) NOT NULL,
  html MEDIUMTEXT NOT NULL,
  valid_from DATETIME NOT NULL,
  valid_to DATETIME NULL,
  changed_by BIGINT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY op_content_slug_valid_to (slug, valid_to)
);
