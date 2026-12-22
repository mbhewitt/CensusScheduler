-- #850 (Mew 2026-11-27): yearly content calendar. Every piece of text that is
-- refreshed each season gets an owner, an "update by" date and a release
-- date; owners get reminders (cron/content-calendar). #469: an entry tied to
-- a checklist item hides that item until its release. "Copy to next year"
-- rolls the entries forward. System-versioned (#620) with changed_by (#878).
CREATE TABLE IF NOT EXISTS op_content_calendar (
  entry_id BIGINT NOT NULL AUTO_INCREMENT,
  year SMALLINT NOT NULL,
  title VARCHAR(200) NOT NULL,
  link VARCHAR(300) NULL,
  checklist_item VARCHAR(64) NULL,
  owner_id BIGINT NULL,
  update_by DATE NULL,
  release_at DATETIME NULL,
  status ENUM('todo','draft','review','published') NOT NULL DEFAULT 'todo',
  notes TEXT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (entry_id),
  KEY year (year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci WITH SYSTEM VERSIONING;

-- 2027 starting list (#850, #638, #469, #527). Owners and most dates are for
-- the content owners to fill in.
INSERT INTO op_content_calendar (year, title, link, checklist_item, update_by, release_at, changed_by)
SELECT * FROM (
  SELECT 2027 AS y, 'Volunteer Interest Survey (VIS) form and its emails' AS t, '/forms' AS l, NULL AS c,
    DATE('2027-01-08') AS u, TIMESTAMP('2027-01-15 09:00:00') AS r, -9 AS cb
  UNION ALL SELECT 2027, 'Camping with Census form and its emails', '/forms', NULL, NULL, NULL, -9
  UNION ALL SELECT 2027, 'Ticketing form and its emails', '/forms', NULL, NULL, NULL, -9
  UNION ALL SELECT 2027, 'Driver application form and its emails', '/forms', NULL, NULL, NULL, -9
  UNION ALL SELECT 2027, 'Lead and driver scheduling round', '/lead-shifts', NULL, NULL, NULL, -9
  UNION ALL SELECT 2027, 'Checklist and homepage text', '/shared-text', NULL, NULL, NULL, -9
  UNION ALL SELECT 2027, 'Shift emails', '/emails', NULL, NULL, NULL, -9
  UNION ALL SELECT 2027, 'Training pages (checklist item hidden until released)', '/training', 'training', NULL, NULL, -9
  UNION ALL SELECT 2027, 'Pre-playa "read-only after <date>" warning (#638)', '/shared-text', NULL, NULL, NULL, -9
  UNION ALL SELECT 2027, 'July recruitment nudge 1 (#527)', '/emails', NULL, DATE('2027-06-24'), TIMESTAMP('2027-07-01 09:00:00'), -9
  UNION ALL SELECT 2027, 'July recruitment nudge 2 (#527)', '/emails', NULL, DATE('2027-07-08'), TIMESTAMP('2027-07-15 09:00:00'), -9
  UNION ALL SELECT 2027, 'July recruitment nudge 3 (#527)', '/emails', NULL, DATE('2027-07-22'), TIMESTAMP('2027-07-29 09:00:00'), -9
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM op_content_calendar);
