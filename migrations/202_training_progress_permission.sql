-- P35: the training progress page (who has finished which course, and who is
-- signed up for a shift without the course it needs). Admins and Volunteer
-- Coordinators; editable on /permissions.
INSERT INTO op_permission_grant
  (permission, grantee_type, grantee_id, relationship, subject, window_key, place)
SELECT g.p, 'role', g.r, 'everyone', 'any', NULL, 'any'
FROM (
  SELECT 'training:progress' AS p, 1 AS r
  UNION ALL SELECT 'training:progress', 2000052
) AS g
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant AS x
  WHERE x.permission = g.p AND x.grantee_type = 'role' AND x.grantee_id = g.r
);
