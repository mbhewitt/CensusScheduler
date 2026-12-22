-- #762 (Mew 2026-11-30): volunteers upload their Census photos. Files go to
-- storage (Google Drive {year} photos folder once a Shared Drive exists, local
-- disk until then); the catalogue is here. Private to the uploader until a
-- ContentEditor approves it (visible to signed-in volunteers). Before that the
-- uploader may delete it; after, they can only request removal and a curator
-- decides (Mew 11/30: we can't pull one we've published elsewhere).
-- file_ref = what's shown (an edit of the original); original_ref is never
-- changed. consent_content_id = the photos.consent text version agreed to.
-- System-versioned (#620) with changed_by (#878).
CREATE TABLE IF NOT EXISTS op_photos (
  id INT NOT NULL AUTO_INCREMENT,
  shiftboard_id BIGINT NOT NULL,
  year SMALLINT NOT NULL,
  original_ref VARCHAR(255) NOT NULL,
  file_ref VARCHAR(255) NOT NULL,
  sha256 CHAR(64) NOT NULL,
  width INT NOT NULL,
  height INT NOT NULL,
  edits JSON NULL,
  description TEXT NULL,
  tags VARCHAR(500) NOT NULL DEFAULT '',
  credit ENUM('playa', 'world', 'none') NOT NULL DEFAULT 'playa',
  visible TINYINT(1) NOT NULL DEFAULT 0,
  consent_content_id INT NULL,
  consent_at DATETIME NOT NULL,
  removal_requested_by BIGINT NULL,
  removal_note TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  changed_by BIGINT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_photo_owner_sha (shiftboard_id, sha256),
  KEY ix_photo_visible (visible, year)
) WITH SYSTEM VERSIONING;

-- grid thumbnails, kept out of the versioned table so edits don't copy blobs
CREATE TABLE IF NOT EXISTS op_photo_thumbs (
  photo_id INT NOT NULL,
  bytes MEDIUMBLOB NOT NULL,
  PRIMARY KEY (photo_id)
);
