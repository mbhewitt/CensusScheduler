-- #845 / #846: decisions on a form's answers (Camping: which camp; Ticketing:
-- ticket + vehicle pass; later the Driver approval). The form defines them
-- (op_forms.decisions, JSON: [{key, label, options: [{value, label, roleId,
-- capacity, email}]}]); one row per person per decision holds the choice.
-- Versioned with changed_by, so history says who decided and when.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_forms ADD COLUMN IF NOT EXISTS decisions JSON NULL AFTER questions;
CREATE TABLE IF NOT EXISTS op_form_decisions (
  form_id INT NOT NULL,
  shiftboard_id BIGINT NOT NULL,
  decision_key VARCHAR(40) NOT NULL,
  value VARCHAR(40) NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (form_id, shiftboard_id, decision_key)
) WITH SYSTEM VERSIONING;
