-- #613 (Mew 2026-11-27): per-requirement exemptions are one generic "Exempt"
-- role plus this table saying which requirements it waives for whom.
-- requirement: course:<training_id>, prereq:<shift_category_id>,
-- points:<role_id> or lab-steward. System-versioned with changed_by.
SET @@system_versioning_alter_history = KEEP;

INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000080, 'Exempt', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

CREATE TABLE IF NOT EXISTS op_exemptions (
  shiftboard_id BIGINT NOT NULL,
  requirement VARCHAR(32) NOT NULL,
  reason VARCHAR(255) NOT NULL DEFAULT '',
  changed_by BIGINT NULL,
  PRIMARY KEY (shiftboard_id, requirement)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- Admins only to start; more roles can be granted on /permissions.
INSERT INTO op_permission_grant
  (permission, grantee_type, grantee_id, relationship, subject, window_key, place)
SELECT 'exemptions:manage', 'role', 1, 'everyone', 'any', NULL, 'any' FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant WHERE permission = 'exemptions:manage'
);
