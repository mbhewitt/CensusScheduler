-- #844: yearly forms (VIS first; Camping / Ticketing / Driver later), authored
-- in the app. One row per (slug, year): each year's form is independent, with
-- its own questions and answers. Questions live in the row as JSON, answers
-- keyed by question id, so editing a form never needs a schema change.
-- Both tables are system-versioned (#620) with changed_by (#878).
CREATE TABLE IF NOT EXISTS op_forms (
  form_id INT NOT NULL AUTO_INCREMENT,
  slug VARCHAR(40) NOT NULL,
  year SMALLINT NOT NULL,
  title VARCHAR(200) NOT NULL,
  intro TEXT NULL,
  questions JSON NOT NULL,
  -- draft: editors + admins (preview = the review step); published: shown
  -- to volunteers between opens_at and closes_at (Pacific, NULL = no limit)
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  opens_at DATETIME NULL,
  closes_at DATETIME NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (form_id),
  UNIQUE KEY uq_form_slug_year (slug, year)
) WITH SYSTEM VERSIONING;

CREATE TABLE IF NOT EXISTS op_form_responses (
  form_id INT NOT NULL,
  shiftboard_id BIGINT NOT NULL,
  answers JSON NOT NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  changed_by BIGINT NULL,
  PRIMARY KEY (form_id, shiftboard_id)
) WITH SYSTEM VERSIONING;

-- FormEditor (Mew 2026-11-29, Rescue first): edits forms alongside SuperAdmin.
SET @@system_versioning_alter_history = KEEP;
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000044, 'FormEditor', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);
