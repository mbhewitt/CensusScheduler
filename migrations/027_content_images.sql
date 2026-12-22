-- #873 editor b: images inserted or pasted into editable copy / descriptions.
-- Stored here and served at /api/content/images/<id>, so the html keeps a
-- short src instead of a data: URL (op_content history copies the html on
-- every save, and signed-out Home fetches all current copy). Immutable rows:
-- replacing an image uploads a new one.
CREATE TABLE IF NOT EXISTS op_content_images (
  id INT NOT NULL AUTO_INCREMENT,
  mime VARCHAR(20) NOT NULL,
  bytes MEDIUMBLOB NOT NULL,
  changed_by BIGINT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);
