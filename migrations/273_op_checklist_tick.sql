-- #745 shift checklists: one row per step ticked on one shift time. The steps
-- themselves are editable copy (op_content "shift.checklist.*"); item_key is a
-- hash of the list and the step's wording, so a reworded step starts unticked.
-- Who ticked and when come from changed_by and ROW_START; unticking keeps the
-- row (ticked = 0) and history keeps every change.
CREATE TABLE IF NOT EXISTS op_checklist_tick (
  shift_times_id BIGINT NOT NULL,
  item_key CHAR(40) NOT NULL,
  item_text VARCHAR(500) NOT NULL,
  ticked TINYINT(1) NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (shift_times_id, item_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- Who reads and ticks a shift's checklists, editable on /permissions: the
-- shift's own leads, any VolunteerCoordinator, Managers and Admins. (The
-- driver checklist is also open to the shift's driver; that rule is in code.)
INSERT INTO op_permission_grant (permission, grantee_type, grantee_id)
SELECT 'shift_checklist:use', g.grantee_type, g.grantee_id
FROM (
  SELECT 'shift_lead' AS grantee_type, NULL AS grantee_id
  UNION ALL SELECT 'role', 1
  UNION ALL SELECT 'role', 2000051
  UNION ALL SELECT 'role', 2000052
) AS g
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant WHERE permission = 'shift_checklist:use'
);
