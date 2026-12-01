-- #804 / #940 (Mew 2026-11-30): configurable permissions. One row in
-- op_permission_grant = one grant; a user may do something if ANY grant
-- matches (grants only allow). Admins edit them on /permissions. Permission
-- names live in client/src/lib/permissions.logic.ts (a permission only means
-- something once code checks it). Builds on the #806 draft.
-- System-versioned (#620) with changed_by (#878).

-- Named time windows, relative to the shift acted on. NULL anchor = open.
CREATE TABLE IF NOT EXISTS op_time_window (
  window_key VARCHAR(32) NOT NULL,
  label VARCHAR(64) NOT NULL,
  start_anchor ENUM('shift_start','shift_end') NULL,
  start_offset_min INT NOT NULL DEFAULT 0,
  end_anchor ENUM('shift_start','shift_end') NULL,
  end_offset_min INT NOT NULL DEFAULT 0,
  changed_by BIGINT NULL,
  PRIMARY KEY (window_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- Same values as client/src/constants.ts (CHECK_IN_BEFORE_HOURS /
-- CHECK_OUT_AFTER_HOURS, CHECK_IN_WINDOW_*_MIN) and the 24h self-drop grace.
INSERT INTO op_time_window
  (window_key, label, start_anchor, start_offset_min, end_anchor, end_offset_min)
VALUES
  ('checkin', 'Check-in window (1 hour before to 2 hours after)',
    'shift_start', -60, 'shift_end', 120),
  ('walkup_checkin', 'Tablet walk-up (30 minutes either side of the start)',
    'shift_start', -30, 'shift_start', 30),
  ('self_drop', 'Until a day after the shift ends', NULL, 0, 'shift_end', 1440)
ON DUPLICATE KEY UPDATE label = VALUES(label);

--   grantee:  anyone (signed out too) · signed_in · role (op_roles) ·
--             shift_lead (holds a lead position ON the shift acted on)
--   relation: everyone · self (the person acted on is the actor) ·
--             shift (actor and person acted on are both on the shift)
--   subject:  any · lead · non_lead (the person acted on, on this shift)
CREATE TABLE IF NOT EXISTS op_permission_grant (
  grant_id BIGINT NOT NULL AUTO_INCREMENT,
  permission VARCHAR(64) NOT NULL,
  grantee_type ENUM('anyone','signed_in','role','shift_lead') NOT NULL,
  grantee_id BIGINT NULL,
  relationship ENUM('everyone','self','shift') NOT NULL DEFAULT 'everyone',
  subject ENUM('any','lead','non_lead') NOT NULL DEFAULT 'any',
  window_key VARCHAR(32) NULL,
  place ENUM('any','on_playa','off_playa') NOT NULL DEFAULT 'any',
  changed_by BIGINT NULL,
  PRIMARY KEY (grant_id),
  KEY permission (permission)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- New roles (#940). VolunteerCoordinator = any VC; the department roles name
-- which department they head.
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000051, 'Manager', 1, 'system'),
  (2000052, 'VolunteerCoordinator', 1, 'system'),
  (2000053, 'SamplingVC', 1, 'system'),
  (2000054, 'DriverVC', 1, 'system'),
  (2000055, 'OutreachVC', 1, 'system'),
  (2000056, 'DataEntryVC', 1, 'system'),
  (2000057, 'SetupStrikeVC', 1, 'system'),
  (2000058, 'ShiftEditor', 1, 'system'),
  (2000059, 'ResetPassword', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

-- Cascading roles (Mew 11/30): holding role_id also counts as holding
-- included_role_id (and whatever that includes) for permissions.
CREATE TABLE IF NOT EXISTS op_role_include (
  role_id BIGINT NOT NULL,
  included_role_id BIGINT NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (role_id, included_role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- every department VC is a VolunteerCoordinator
INSERT IGNORE INTO op_role_include (role_id, included_role_id, changed_by)
VALUES (2000053, 2000052, -9), (2000054, 2000052, -9), (2000055, 2000052, -9),
  (2000056, 2000052, -9), (2000057, 2000052, -9);

-- Mew 11/30: Managers = Rescue, Random; VCs = Miah, Rescue, Emby, CaliGreen,
-- alek; ShiftEditor = Chipper, Random, Rescue. Department VC roles wait on
-- Mew (#940 Q6).
INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role, changed_by)
SELECT v.id, v.role, true, -9 FROM (
  SELECT 3265 AS id, 2000051 AS role UNION ALL SELECT 22540, 2000051
  UNION ALL SELECT 831722, 2000052 UNION ALL SELECT 3265, 2000052
  UNION ALL SELECT 18998, 2000052 UNION ALL SELECT 33843, 2000052
  UNION ALL SELECT 38872, 2000052
  UNION ALL SELECT 23697, 2000058 UNION ALL SELECT 22540, 2000058
  UNION ALL SELECT 3265, 2000058
) AS v
JOIN op_volunteers AS ov ON ov.shiftboard_id = v.id
ON DUPLICATE KEY UPDATE remove_role = false, add_role = true, changed_by = -9;

-- Day-one grants. Role 1 = Admin (SuperAdmin today), role 2 = the old Admin
-- list until #940 R3 removes it.
INSERT INTO op_permission_grant
  (permission, grantee_type, grantee_id, relationship, subject, window_key, place)
SELECT p, 'role', r, 'everyone', 'any', NULL, 'any'
FROM (SELECT 1 AS r UNION ALL SELECT 2) AS admins
CROSS JOIN (
  SELECT 'shift_volunteers:add' AS p UNION ALL SELECT 'shift_volunteers:remove'
  UNION ALL SELECT 'shift_volunteers:check_in' UNION ALL SELECT 'reviews:write'
  UNION ALL SELECT 'reviews:view' UNION ALL SELECT 'shift:cancel'
  UNION ALL SELECT 'volunteer_passcode:reset'
) AS t
WHERE NOT EXISTS (SELECT 1 FROM op_permission_grant);

INSERT INTO op_permission_grant
  (permission, grantee_type, grantee_id, relationship, subject, window_key, place)
SELECT * FROM (
  -- Admin only: shift setup, the permissions page
  SELECT 'shift_setup:update' AS p, 'role' AS gt, 1 AS gid, 'everyone' AS rel,
    'any' AS subj, NULL AS w, 'any' AS place
  UNION ALL SELECT 'permissions:manage', 'role', 1, 'everyone', 'any', NULL, 'any'
  -- ShiftEditor edits shifts; off playa they cancel too (#940 Q5 default)
  UNION ALL SELECT 'shift_setup:update', 'role', 2000058, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift:cancel', 'role', 2000058, 'everyone', 'any', NULL, 'off_playa'
  -- On playa a shift's leads, any VC or a Manager cancel it (R7)
  UNION ALL SELECT 'shift:cancel', 'shift_lead', NULL, 'everyone', 'any', NULL, 'on_playa'
  UNION ALL SELECT 'shift:cancel', 'role', 2000052, 'everyone', 'any', NULL, 'on_playa'
  UNION ALL SELECT 'shift:cancel', 'role', 2000051, 'everyone', 'any', NULL, 'on_playa'
  -- ResetPassword looks people up and resets their passcode (R2)
  UNION ALL SELECT 'volunteer_passcode:reset', 'role', 2000059, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'volunteer_passcode:reset', 'signed_in', NULL, 'self', 'any', NULL, 'any'
  -- Everyone signs themselves up and drops (until a day after the end)
  UNION ALL SELECT 'shift_volunteers:add', 'signed_in', NULL, 'self', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:remove', 'signed_in', NULL, 'self', 'any', 'self_drop', 'any'
  -- A lead runs the roster of a shift they lead, any time (R4)
  UNION ALL SELECT 'shift_volunteers:add', 'shift_lead', NULL, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:remove', 'shift_lead', NULL, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:check_in', 'shift_lead', NULL, 'everyone', 'any', NULL, 'any'
  -- Inside the check-in window on playa nothing changes (Mew 11/30 Q3):
  -- anyone signed in checks people in and adds them; signed-out tablets
  -- check in during the walk-up window
  UNION ALL SELECT 'shift_volunteers:check_in', 'signed_in', NULL, 'everyone', 'any', 'checkin', 'on_playa'
  UNION ALL SELECT 'shift_volunteers:add', 'signed_in', NULL, 'everyone', 'any', 'checkin', 'on_playa'
  UNION ALL SELECT 'shift_volunteers:check_in', 'anyone', NULL, 'everyone', 'any', 'walkup_checkin', 'on_playa'
  -- Reviews (R5, R10): a lead reviews and sees non-leads on their shift
  -- (only that shift's reviews: a hard rule in the code); VCs and Managers
  -- review and see everyone, leads included
  UNION ALL SELECT 'reviews:write', 'shift_lead', NULL, 'everyone', 'non_lead', NULL, 'any'
  UNION ALL SELECT 'reviews:view', 'shift_lead', NULL, 'everyone', 'non_lead', NULL, 'any'
  UNION ALL SELECT 'reviews:write', 'role', 2000052, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'reviews:view', 'role', 2000052, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'reviews:write', 'role', 2000051, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'reviews:view', 'role', 2000051, 'everyone', 'any', NULL, 'any'
  -- VCs and Managers run any roster (assumption, told Mew)
  UNION ALL SELECT 'shift_volunteers:add', 'role', 2000052, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:remove', 'role', 2000052, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:check_in', 'role', 2000052, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:add', 'role', 2000051, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:remove', 'role', 2000051, 'everyone', 'any', NULL, 'any'
  UNION ALL SELECT 'shift_volunteers:check_in', 'role', 2000051, 'everyone', 'any', NULL, 'any'
) AS seed
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant WHERE permission = 'permissions:manage'
);
