-- #817: training quizzes graded on the server; a course's quizzes must all be
-- passed before "Record my completion". One row per volunteer per quiz passed.
CREATE TABLE IF NOT EXISTS op_training_quiz_pass (
  shiftboard_id INT NOT NULL,
  course VARCHAR(64) NOT NULL,
  quiz_id INT NOT NULL,
  passed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (shiftboard_id, course, quiz_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_bin;

-- #817: edit the training pages (drafts, publish, history). ContentEditors
-- already can; this adds Admins and Volunteer Coordinators, editable on
-- /permissions.
INSERT INTO op_permission_grant
  (permission, grantee_type, grantee_id, relationship, subject, window_key, place)
SELECT g.p, 'role', g.r, 'everyone', 'any', NULL, 'any'
FROM (
  SELECT 'training:edit' AS p, 1 AS r UNION ALL SELECT 'training:edit', 2000052
) AS g
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant AS x
  WHERE x.permission = g.p AND x.grantee_type = 'role' AND x.grantee_id = g.r
);
