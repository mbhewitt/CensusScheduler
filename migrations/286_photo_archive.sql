-- #847: the multi-year photo archive already on Drive. One row per picture,
-- proposed by etl/photo_archive_import.py from a folder listing and confirmed
-- by a curator at /photos/archive. The files stay where they are (drive_id
-- points at them); curators only until reviewed. Credit is the photographer:
-- nobody pictured is tagged (#762 defaults).
CREATE TABLE IF NOT EXISTS op_photo_archive (
  drive_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  folder_path VARCHAR(500) NOT NULL DEFAULT '',
  file_date DATE NULL,
  year SMALLINT NULL,
  category VARCHAR(64) NOT NULL DEFAULT '',
  credit_shiftboard_id BIGINT NULL,
  status ENUM('proposed', 'confirmed', 'skipped') NOT NULL DEFAULT 'proposed',
  changed_by BIGINT NULL,
  PRIMARY KEY (drive_id),
  KEY ix_photo_archive_folder (folder_path(191), status)
) WITH SYSTEM VERSIONING;
