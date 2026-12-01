-- #734: lab data entry of the paper sampling forms (spec: experiments/
-- 2026-09-16_E001_DataEntryAnalysis/APP_SPEC.md, plus Mew 2026-11-26:
-- encrypted, heavily guarded, provisioned lab laptops only).
--
-- Answers are stored AES-256-GCM encrypted by the app (ENTRY_DATA_KEY); the
-- database never holds them in the clear. Edits keep every old version
-- (system versioning), with changed_by naming who made each one.

-- The paper form for a year: an ordered list of fields (see
-- client/src/lib/dataEntry.logic.ts EntryField). A new questionnaire = a new row.
CREATE TABLE IF NOT EXISTS op_entry_layout (
  year SMALLINT NOT NULL,
  fields JSON NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- One envelope = one sampling shift's paper for a site (and lane at Gate).
-- rekey_of: a blind second keying of another envelope, to measure error rates.
CREATE TABLE IF NOT EXISTS op_entry_envelope (
  envelope_id INT NOT NULL AUTO_INCREMENT,
  year SMALLINT NOT NULL,
  site VARCHAR(16) NOT NULL,
  shift_date DATE NOT NULL,
  shift_label VARCHAR(16) NOT NULL DEFAULT '',
  lane VARCHAR(8) NOT NULL DEFAULT '',
  rekey_of INT NULL,
  keyed_by BIGINT NOT NULL,
  keyed_at DATETIME NOT NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (envelope_id),
  KEY year_site (year, site, shift_date),
  KEY rekey_of (rekey_of)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- One paper form. answers = iv(12) | tag(16) | ciphertext of the JSON answers.
-- keyed_at is Pacific time (shift times are), so a lead's shift can scope it.
CREATE TABLE IF NOT EXISTS op_entry_form (
  form_id INT NOT NULL AUTO_INCREMENT,
  envelope_id INT NOT NULL,
  seq SMALLINT NOT NULL,
  answers VARBINARY(8192) NOT NULL,
  keyed_by BIGINT NOT NULL,
  keyed_at DATETIME NOT NULL,
  keyed_ms INT NULL,
  remove_form BOOLEAN NOT NULL DEFAULT false,
  changed_by BIGINT NULL,
  PRIMARY KEY (form_id),
  UNIQUE KEY envelope_seq (envelope_id, seq),
  KEY keyed (keyed_by, keyed_at),
  CONSTRAINT fk_entry_form_envelope FOREIGN KEY (envelope_id)
    REFERENCES op_entry_envelope (envelope_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;

-- Laptops provisioned for data entry (the keying screen works only there).
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_provision_tokens
  ADD COLUMN IF NOT EXISTS kind ENUM('tablet','data-entry') NOT NULL DEFAULT 'tablet';

-- Statistician (Murrs): read-only analysis + full download, any device.
INSERT INTO op_roles (role_id, role, display, role_src) VALUES
  (2000060, 'Statistician', 1, 'system')
ON DUPLICATE KEY UPDATE role = VALUES(role), role_src = VALUES(role_src);

-- Who may do what (editable on /permissions):
--   entry:key    Data Entry 25312, Data Entry Lead 36985, DataEntryVC 2000056, Admin
--   entry:lead   Data Entry Lead 36985, DataEntryVC 2000056, Admin
--                (a lead sees forms keyed during the shifts they lead)
--   entry:view   DataEntryVC 2000056 (coordinator), Statistician, Admin
--   entry:export Statistician, Admin
INSERT INTO op_permission_grant
  (permission, grantee_type, grantee_id, relationship, subject, window_key, place)
SELECT g.p, 'role', g.r, 'everyone', 'any', NULL, 'any'
FROM (
  SELECT 'entry:key' AS p, 25312 AS r UNION ALL SELECT 'entry:key', 36985
  UNION ALL SELECT 'entry:key', 2000056 UNION ALL SELECT 'entry:key', 1
  UNION ALL SELECT 'entry:lead', 36985 UNION ALL SELECT 'entry:lead', 2000056
  UNION ALL SELECT 'entry:lead', 1
  UNION ALL SELECT 'entry:view', 2000056 UNION ALL SELECT 'entry:view', 2000060
  UNION ALL SELECT 'entry:view', 1
  UNION ALL SELECT 'entry:export', 2000060 UNION ALL SELECT 'entry:export', 1
) AS g
WHERE NOT EXISTS (
  SELECT 1 FROM op_permission_grant AS x
  WHERE x.permission = g.p AND x.grantee_type = 'role' AND x.grantee_id = g.r
);

-- The 2026 form (the E001 analysis); 2027 gets its own row once it's final.
INSERT IGNORE INTO op_entry_layout (year, fields, changed_by) VALUES (2026, '[
  {"id":"clicker","label":"Clicker #","type":"num","digits":3},
  {"id":"pnum","label":"Person #","type":"num","digits":2},
  {"id":"pden","label":"of #","type":"num","digits":2},
  {"id":"q1","label":"1. Age","type":"num","digits":2,"min":16,"max":99},
  {"id":"q2","label":"2. Residence","type":"choice","options":["NV","CA","US other*","Canada","Mexico","Europe*","Oceania*","Middle East*","Asia*","Central America*","South America*","Africa*","Other*"]},
  {"id":"q3","label":"3. Burns attended","type":"choice","options":["1st","2nd","3rd","4-5th","6-7th","8-11th","12-15th","16-19th","20+"]},
  {"id":"q4","label":"4. Regionals","type":"choice","options":["Never","Once","Multiple"]},
  {"id":"q5","label":"5. Gender","type":"choice","options":["Woman","Man","Self-describe*"]},
  {"id":"q6","label":"6. Race/ethnicity","type":"multi","options":["Native American","Asian","Black","Pacific Islander","White","MENA","Hispanic/Latino","Other*"]},
  {"id":"q7","label":"7. Income","type":"choice","options":["None","<25k","25-50k","50-100k","100-500k","500k+"]},
  {"id":"q8","label":"8. Education","type":"choice","options":["<High school","High school","Trade","Some college","Associate","Bachelor","Master","Doctorate","Other*"]},
  {"id":"q9","label":"9. Voted","type":"choice","options":["Yes","No","Not eligible"]},
  {"id":"q10","label":"10. Ticket sale","type":"choice","options":["Standard","Stewards","Staff/Volunteer","Other*"]}
]', -9);
