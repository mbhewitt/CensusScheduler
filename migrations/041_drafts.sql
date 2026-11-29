-- #907 (Mew 2026-11-29): setup edits (shift types, positions, categories,
-- shift times, form questions, roles, publishing windows) save as a draft;
-- a FormEditor reviews the diff and publishes. A row is one pending change:
-- the API request to replay on publish, plus the "before" the editor loaded
-- so the diff can be shown. Published / discarded drafts are deleted; the
-- change itself is then in the versioned table's history.
CREATE TABLE IF NOT EXISTS op_drafts (
  draft_id INT AUTO_INCREMENT PRIMARY KEY,
  path VARCHAR(255) NOT NULL, -- API path the change is sent to
  method VARCHAR(8) NOT NULL,
  label VARCHAR(255) NOT NULL, -- what it is, for people
  before_json JSON NULL, -- request body as loaded (NULL = new)
  after_json JSON NULL, -- request body to send (NULL = no body)
  changed_by INT NOT NULL,
  saved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_drafts_path (path)
);
