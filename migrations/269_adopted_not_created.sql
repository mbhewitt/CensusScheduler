-- #780: first Okta login of a person Shiftboard already knew stored them as a
-- brand-new volunteer (create_volunteer = 1), which left world name and email
-- editable on their account page. Correct the rows whose id is in the
-- Shiftboard mirror. Boxes without sb_pinfo have nothing to correct.
-- Idempotent.
SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.tables
          WHERE table_schema = DATABASE() AND table_name = 'sb_pinfo'),
  'UPDATE op_volunteers SET create_volunteer = 0, changed_by = -9
   WHERE create_volunteer = 1
     AND shiftboard_id IN (SELECT shiftboard_id FROM sb_pinfo)',
  'DO 0'
);
PREPARE s FROM @sql;
EXECUTE s;
DEALLOCATE PREPARE s;
