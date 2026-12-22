-- #760 (Mew 2026-11-30): lead + driver assignment, replacing the Google Form.
-- Admins hand-pick invitees with the LeadInvite role (Census Driver holders
-- are asked about driver positions). Each invitee marks every lead / critical
-- shift they're eligible for preferred / if needed / can't. The scheduler
-- drafts assignments (nothing blocks); Publish adds them through the normal
-- add path and sends each person one email.
-- System-versioned (#620) with changed_by (#878).
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000050, 'LeadInvite', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

CREATE TABLE IF NOT EXISTS op_lead_prefs (
  shiftboard_id BIGINT NOT NULL,
  time_position_id BIGINT NOT NULL,
  pref ENUM('preferred', 'if_needed', 'cant') NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (shiftboard_id, time_position_id)
) WITH SYSTEM VERSIONING;

-- draft assignments; Publish turns each into a signup and deletes it
CREATE TABLE IF NOT EXISTS op_lead_assignments (
  shiftboard_id BIGINT NOT NULL,
  time_position_id BIGINT NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (shiftboard_id, time_position_id)
) WITH SYSTEM VERSIONING;
