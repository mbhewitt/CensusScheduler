-- #744 shift notes: append-only observations about a shift. The app only ever
-- inserts; who and when come from the row's first version (changed_by,
-- ROW_START), so there are no created_by columns (#766).
-- shiftboard_id NULL = about the shift as a whole. (Set = about one person:
-- reserved for #765, so the two don't need two tables.)
-- client_key makes a retried save (dropped connection) land once.
CREATE TABLE IF NOT EXISTS op_notes (
  note_id BIGINT NOT NULL AUTO_INCREMENT,
  shift_times_id BIGINT NOT NULL,
  shiftboard_id BIGINT NULL,
  kind VARCHAR(16) NOT NULL,
  note VARCHAR(2000) NOT NULL,
  client_key VARCHAR(64) NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (note_id),
  UNIQUE KEY client_key (client_key),
  KEY shift_times_id (shift_times_id),
  KEY shiftboard_id (shiftboard_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- Who reads and writes shift notes, editable on /permissions: the shift's own
-- leads (through their shift), any VolunteerCoordinator, Managers and Admins.
INSERT INTO op_permission_grant (permission, grantee_type, grantee_id)
SELECT p.permission, g.grantee_type, g.grantee_id
FROM (SELECT 'shift_notes:view' AS permission
      UNION ALL SELECT 'shift_notes:write') AS p
CROSS JOIN (
  SELECT 'shift_lead' AS grantee_type, NULL AS grantee_id
  UNION ALL SELECT 'role', 1
  UNION ALL SELECT 'role', 2000051
  UNION ALL SELECT 'role', 2000052
) AS g
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant WHERE permission LIKE 'shift\_notes:%'
);
