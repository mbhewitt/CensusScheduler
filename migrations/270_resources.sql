-- #702: shared gear (DataBeast, radios, clickers) assigned to shift times.
-- quantity = how many units exist; an assignment takes some of them for the
-- length of a shift. Deletes are timestamps. Idempotent.
CREATE TABLE IF NOT EXISTS op_resources (
  resource_id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(128) NOT NULL,
  type VARCHAR(64) NOT NULL DEFAULT '',
  quantity INT NOT NULL DEFAULT 1,
  notes TEXT NULL,
  deleted_at DATETIME NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (resource_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

CREATE TABLE IF NOT EXISTS op_resource_shifts (
  resource_id BIGINT NOT NULL,
  shift_times_id BIGINT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  removed_at DATETIME NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (resource_id, shift_times_id),
  KEY ix_resource_shift (shift_times_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- Who sees a shift's resources on its page: Admins, Volunteer Coordinators and
-- the shift's leads. Editable on /permissions. Only Admins change them.
INSERT INTO op_permission_grant
  (permission, grantee_type, grantee_id, relationship, subject, window_key, place)
SELECT 'resources:view', g.t, g.r, 'everyone', 'any', NULL, 'any'
FROM (
  SELECT 'role' AS t, 1 AS r
  UNION ALL SELECT 'role', 2000052
  UNION ALL SELECT 'shift_lead', NULL
) AS g
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant AS x
  WHERE x.permission = 'resources:view' AND x.grantee_type = g.t
    AND x.grantee_id <=> g.r
);
