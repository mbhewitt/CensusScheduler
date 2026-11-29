-- #848 (Mew 2026-11-29): exclusions are plain roles, not a new table ("handled
-- with roles to avoid creating another thing"). Only admins see someone's
-- roles, so they are display=1 and assigned like any other role.
--   NoLogin       blocks Okta + passcode sign-in; live sessions get 401
--   NoCamping     enforced by the camping form (#845)
--   NoTicketHelp  enforced by the ticketing form (#846)
--   DoNotContact  the mail queue skips every email to them
-- Shift types and positions get hidden_role_id: whoever holds that role does
-- not see them and cannot sign up (the reverse of op_position_type.role_id).
SET @@system_versioning_alter_history = KEEP;

INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000040, 'NoLogin', 1, 'system'),
  (2000041, 'NoCamping', 1, 'system'),
  (2000042, 'NoTicketHelp', 1, 'system'),
  (2000043, 'DoNotContact', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

ALTER TABLE op_shift_name
  ADD COLUMN IF NOT EXISTS hidden_role_id BIGINT NULL AFTER default_checked_in;
ALTER TABLE op_position_type
  ADD COLUMN IF NOT EXISTS hidden_role_id BIGINT NULL AFTER role_id;
