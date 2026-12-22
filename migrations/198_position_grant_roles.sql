-- #807 section 1: roles given to whoever signs up for, or is assigned to, a
-- position. The role stays if they later come off the shift.
CREATE TABLE IF NOT EXISTS op_position_grant_roles (
  position_type_id BIGINT NOT NULL,
  role_id BIGINT NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (position_type_id, role_id)
) WITH SYSTEM VERSIONING;
