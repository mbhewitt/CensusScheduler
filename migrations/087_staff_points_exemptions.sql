-- #580: Staff used to waive the camp and ticket shift points too. It now means a
-- staff credential only, so whoever holds it today keeps that waiver as an
-- exemption and nothing changes for them. Rows come from role holders; nobody is
-- named here. A re-run never brings back an exemption that was removed.
INSERT INTO op_exemptions (shiftboard_id, requirement, reason)
SELECT vr.shiftboard_id, CONCAT('points:', r.role_id), 'Staff before #580'
FROM op_volunteer_roles AS vr
JOIN op_roles AS r ON r.census_shift_points IS NOT NULL AND r.delete_role = 0
WHERE vr.role_id = 2000006 AND vr.remove_role = 0
  AND NOT EXISTS (
    SELECT 1 FROM op_exemptions FOR SYSTEM_TIME ALL AS x
    WHERE x.shiftboard_id = vr.shiftboard_id
      AND x.requirement = CONCAT('points:', r.role_id)
  );

-- exemptions only count while the Exempt role is held
INSERT IGNORE INTO op_volunteer_roles (shiftboard_id, role_id, add_role, remove_role)
SELECT DISTINCT shiftboard_id, 2000080, 1, 0 FROM op_exemptions
WHERE reason = 'Staff before #580';
