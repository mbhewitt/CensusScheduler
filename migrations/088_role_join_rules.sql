-- #426: roles granted from shift history when someone first signs in. One row
-- per rule, editable by admins at /role-rules.
CREATE TABLE IF NOT EXISTS op_role_join_rule (
  rule_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  role_id BIGINT NOT NULL,
  shift_category VARCHAR(128) NOT NULL, -- LIKE pattern on the shift history
  min_count INT NOT NULL, -- completed shifts needed
  years INT NOT NULL, -- burn years back from the current one
  changed_by BIGINT NULL
) WITH SYSTEM VERSIONING;

-- Census Random Sampler: two or more completed sampling shifts in 5 years. Only
-- where that role exists, and a deleted rule is not brought back by a re-run.
INSERT INTO op_role_join_rule (role_id, shift_category, min_count, years)
SELECT role_id, '%Sampling', 2, 5 FROM op_roles
WHERE role_id = 43174 AND NOT EXISTS (
  SELECT 1 FROM op_role_join_rule FOR SYSTEM_TIME ALL WHERE role_id = 43174
);
