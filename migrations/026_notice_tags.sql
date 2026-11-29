-- #882: shift notices by tag. A notice's text is editable copy in op_content
-- (slug notice.<tag>, Edit + History like the help text); this table puts a
-- tag on a shift time (main use), shift type, category or position. A shift
-- shows the notices on its time, type and category; position notices show
-- for that position. System-versioned with changed_by, like the other
-- record tables (#620).
CREATE TABLE IF NOT EXISTS op_notice_tags (
  kind ENUM('category', 'position', 'time', 'type') NOT NULL,
  target_id BIGINT NOT NULL,
  tag VARCHAR(50) NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (kind, target_id, tag),
  KEY op_notice_tags_tag (tag)
) WITH SYSTEM VERSIONING;

-- Early Arrival / SAP notice (Mew 2026-11-29): it was pasted into the notes of
-- 23 of the 24 pre-opening shift times (Gate Sampling PreThur missed it). Make
-- it one notice, tag every time that had it plus every active pre-opening
-- on-playa time, then cut the pasted copy out of notes (their own text stays).
-- changed_by NULL = system, so row history doesn't credit the last editor.
SET @notice = 'Early Arrival Notice:\nTo receive a Setup Access Pass (SAP) via Census, you must meet the following criteria:\n\n- Points: Earn at least 12 Census Shift Points (formerly \'SAP Points\'). You can view Census Shift Points (CSP) when you sign up for shifts.\n- Schedule: Work at least one shift every day, starting the day after you arrive until the Gate opens.\n\n**Important:** Eligible volunteers will receive an SAP valid starting the day before their first scheduled shift.';
SET @open_sun = (SELECT MAX(date) FROM op_dates WHERE datename = 'OpenSun');

INSERT INTO op_content (slug, html, valid_from)
SELECT 'notice.early-arrival',
  '<p><strong>Early Arrival Notice</strong></p><p>To receive a Setup Access Pass (SAP) via Census, you must meet the following criteria:</p><ul><li><p>Points: Earn at least 12 Census Shift Points (formerly \'SAP Points\'). You can view Census Shift Points (CSP) when you sign up for shifts.</p></li><li><p>Schedule: Work at least one shift every day, starting the day after you arrive until the Gate opens.</p></li></ul><p><strong>Important:</strong> Eligible volunteers will receive an SAP valid starting the day before their first scheduled shift.</p>',
  CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM op_content WHERE slug = 'notice.early-arrival');

INSERT IGNORE INTO op_notice_tags (kind, target_id, tag)
SELECT 'time', st.shift_times_id, 'early-arrival'
FROM op_shift_times st
JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
LEFT JOIN op_dates d ON d.date_id = st.start_date_id
WHERE INSTR(st.notes, @notice) > 0
  OR (d.date < @open_sun AND d.date >= @open_sun - INTERVAL 14 DAY
    AND sn.off_playa = false AND sn.delete_shift = false
    AND st.remove_shift_time = false);

UPDATE op_shift_times
SET notes = TRIM(TRAILING '\n' FROM REPLACE(notes, @notice, '')),
  changed_by = NULL
WHERE INSTR(notes, @notice) > 0;
