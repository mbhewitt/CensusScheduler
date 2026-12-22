-- Demo seed: SYNTHETIC data (invented people, ids >= 9000000, example.org mail)
-- so every page has something on it for usability review and screenshots. Load
-- it into a throwaway database after schema + migrations + reference-seed.sql:
--   mariadb <db> < client/e2e/fixtures/demo-seed.sql
-- It moves the whole op_dates calendar so that the day named @demo_today
-- (default 'Mon', the second day of the event) is today, Pacific time, and adds
-- one Gate shift that started 30 minutes ago, so check-in works. To preview the
-- weeks before the event instead:
--   (echo "SET @demo_today='Training';"; cat demo-seed.sql) | mariadb <db>
-- Re-running it replaces the demo rows. Run the e2e suite on a freshly reset
-- database, not on top of this. Every demo volunteer's passcode is 1234.
-- People: 9000001 Dusty (returning), 9000002 Lantern (shift lead), 9000003
-- Compass (volunteer coordinator), 9000004 Marigold (driver), 9000005 Juniper
-- (data entry), 9000100 Newbie (just joined). Photos need image files, so they
-- come from demo-seed-photos.mjs beside this file, run against the running app.

SET NAMES utf8mb4;
SET @demo_today = COALESCE(@demo_today, 'Mon');
SET @now = COALESCE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', 'America/Los_Angeles'),
                    UTC_TIMESTAMP() - INTERVAL 8 HOUR);
SET @today = DATE(@now);
SET @year = YEAR(@today);

SET @move = DATEDIFF(@today, (SELECT date FROM op_dates WHERE datename = @demo_today));
UPDATE op_dates SET date = date + INTERVAL @move DAY;

-- ---------------------------------------------------------------- clean slate
DELETE FROM op_volunteer_shifts WHERE shiftboard_id >= 9000000 OR time_position_id >= 9000000;
DELETE FROM op_volunteer_roles WHERE shiftboard_id >= 9000000;
DELETE FROM op_saps WHERE ticket_id LIKE 'DEMO%';
DELETE FROM op_volunteers WHERE shiftboard_id >= 9000000;
DELETE FROM op_shift_time_position WHERE time_position_id >= 9000000;
DELETE FROM op_shift_times WHERE shift_times_id >= 9000000;
DELETE FROM op_shift_position WHERE shift_position_id >= 9000000;
DELETE FROM op_shift_name WHERE shift_name_id >= 9000000;
DELETE FROM op_position_type WHERE position_type_id >= 9000000;
DELETE FROM op_shift_category WHERE shift_category_id >= 9000000;
DELETE FROM op_shift_history WHERE shiftboard_id >= 9000000;
DELETE FROM op_sap_offbook WHERE email LIKE '%@example.org';
DELETE FROM op_form_responses WHERE form_id >= 9000000;
DELETE FROM op_form_decisions WHERE form_id >= 9000000;
DELETE FROM op_forms WHERE form_id >= 9000000;
DELETE FROM op_content_calendar WHERE entry_id >= 9000000;
DELETE FROM op_drafts WHERE draft_id >= 9000000;
DELETE FROM op_email_queue WHERE `to` LIKE '%@example.org';
DELETE FROM op_qr_codes WHERE filename LIKE 'demo-%';
DELETE FROM op_training_quiz_pass WHERE shiftboard_id >= 9000000;
DELETE FROM op_lead_prefs WHERE shiftboard_id >= 9000000;
DELETE FROM op_lead_assignments WHERE shiftboard_id >= 9000000;

-- the two bare test shift types in reference-seed.sql would show up beside ours
UPDATE op_shift_name SET delete_shift = 1 WHERE shift_name_id IN (3, 15);
UPDATE op_shift_times SET remove_shift_time = 1 WHERE shift_times_id IN (3, 15);
UPDATE op_shift_time_position SET remove_time_position = 1 WHERE time_position_id = 3;

-- ---------------------------------------------------------------- volunteers
INSERT INTO op_volunteers
  (shiftboard_id, playa_name, world_name, email, passcode, location, create_volunteer)
WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 80),
x AS (
  SELECT i,
    ELT(1 + MOD(i - 1, 16), 'Dusty','Lantern','Compass','Marigold','Juniper','Copper',
        'Saffron','Nimbus','Quartz','Tumbleweed','Solstice','Mosaic','Ember','Kite',
        'Pebble','Zephyr') AS a,
    ELT(1 + FLOOR((i - 1) / 16), 'Example','Sample','Demo','Mockwell','Placeholder') AS b,
    ELT(1 + MOD(i * 7, 16), 'Alex','Sam','Jordan','Casey','Riley','Morgan','Quinn','Avery',
        'Rowan','Sage','Emerson','Finley','Harper','Kai','Noel','Reese') AS first
  FROM n
)
SELECT 9000000 + i, CONCAT(a, ' ', b), CONCAT(first, ' ', b),
  CONCAT(LOWER(a), '.', LOWER(b), '@example.org'), '1234',
  IF(MOD(i, 3) = 0, '7:30 & C, look for the orange flag', NULL), 1
FROM x;

INSERT INTO op_volunteers (shiftboard_id, playa_name, world_name, email, passcode, create_volunteer)
VALUES (9000100, 'Newbie Example', 'Robin Example', 'newbie.example@example.org', '1234', 1);

UPDATE op_volunteers SET arrival_date_id = (SELECT date_id FROM op_dates WHERE datename = 'PreWed')
WHERE shiftboard_id BETWEEN 9000001 AND 9000020;

-- ---------------------------------------------------------------- roles
INSERT IGNORE INTO op_roles (role_id, role) VALUES
(2000040,'NoLogin'),(2000043,'DoNotContact'),(2000044,'FormEditor'),(2000047,'ContentEditor'),
(2000050,'LeadInvite'),(2000051,'Manager'),(2000052,'VolunteerCoordinator'),
(2000058,'ShiftEditor'),(2000059,'ResetPassword'),(2000060,'Statistician');

-- everyone but Newbie and the last eleven has signed the behavioral standards
INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role)
SELECT shiftboard_id, 1000012, 1 FROM op_volunteers WHERE shiftboard_id BETWEEN 9000001 AND 9000069;

INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role)
SELECT shiftboard_id, 43174, 1 FROM op_volunteers WHERE shiftboard_id BETWEEN 9000010 AND 9000045;

INSERT IGNORE INTO op_volunteer_roles (shiftboard_id, role_id, add_role) VALUES
(9000001,2000001,1),(9000001,2000002,1),(9000001,43173,1),(9000001,2000050,1),(9000001,2000010,1),
(9000002,92220,1),(9000002,95152,1),(9000002,36984,1),(9000002,2000001,1),(9000002,2000002,1),
(9000003,2000052,1),(9000003,13184,1),(9000003,2000044,1),(9000003,2000047,1),(9000003,2000058,1),
(9000003,2000059,1),(9000004,36983,1),(9000004,2000005,1),(9000005,25312,1),(9000005,2000004,1),
(9000006,36985,1),(9000007,2000051,1),(9000008,2000060,1),(9000009,36983,1),
(9000010,2000009,1),(9000011,2000009,1),(9000012,2000006,1),(9000013,2000020,1),(9000014,2000043,1);

-- ---------------------------------------------------------------- shift setup
UPDATE op_shift_category SET department = 'Gate' WHERE shift_category_id = 3;
INSERT INTO op_shift_category (shift_category_id, shift_category, department, create_category) VALUES
(9000002,'Airport Sampling','Airport',1),(9000003,'Data Entry','Data',1),
(9000004,'Census Lab','Census Lab',1),(9000005,'Outreach','Outreach',1),
(9000006,'Setup and Strike','Core',1),(9000007,'Training','Training',1);

INSERT INTO op_shift_name
  (shift_name_id, shift_name, shift_category_id, core, off_playa, shift_details, create_shift, delete_shift) VALUES
(9000001,'Gate Road Sampling',3,0,0,'<p>Meet at the Census Lab 15 minutes early. We ride out to Gate Road together.</p>',1,0),
(9000002,'Airport Sampling',9000002,0,0,'<p>Sample participants arriving by air. Closed-toe shoes required.</p>',1,0),
(9000003,'Data Entry',9000003,0,0,'<p>Type sampling forms into the database at the Census Lab.</p>',1,0),
(9000004,'Lab Hosting',9000004,0,0,'<p>Welcome visitors to the Census Lab and answer questions.</p>',1,0),
(9000005,'Pop-up Lab',9000004,0,0,'<p>Ride the DataBeast to a spot on playa and set up a pop-up lab.</p>',1,0),
(9000006,'Report Dissemination',9000005,0,0,'<p>Take the Friday preliminary report to camps.</p>',1,0),
(9000007,'DataBash',9000005,0,0,'<p>Our volunteer party.</p>',1,0),
(9000008,'Lab Setup',9000006,1,0,'<p>Build the Census Lab. Bring work gloves.</p>',1,0),
(9000009,'Lab Strike',9000006,1,0,'<p>Take the Census Lab down and leave no trace.</p>',1,0),
(9000010,'In-person Sampling Training',9000007,0,0,'<p>Practice the sampling script with a lead.</p>',1,0);

INSERT INTO op_position_type
  (position_type_id, position, `lead`, critical, role_id, prerequisite_id, position_details, create_position) VALUES
(9000001,'Random Sampler',0,0,NULL,NULL,'<p>Walk up to selected vehicles and ask participants to fill in the sampling form.</p>',1),
(9000002,'Traffic Tamer',0,0,NULL,NULL,'<p>Work the lanes ahead of the sampling point.</p>',1),
(9000003,'Gate Sampling Lead',1,1,92220,NULL,'<p>Run the shift: check people in, brief the team, close out.</p>',1),
(9000004,'Census Driver',0,1,36983,NULL,'<p>Drive the team and gear. Driver role required.</p>',1),
(9000005,'Airport Sampler',0,0,NULL,9000007,'<p>Requires the in-person sampling training first.</p>',1),
(9000006,'Airport Sampling Lead',1,1,NULL,NULL,'<p>Run the airport shift.</p>',1),
(9000007,'Data Wiz',0,0,NULL,NULL,'<p>Quick, accurate typing.</p>',1),
(9000008,'Data Entry Lead',1,0,36985,NULL,'<p>Run the data entry shift.</p>',1),
(9000009,'Census Lab Host',0,0,NULL,NULL,'<p>Greet visitors.</p>',1),
(9000010,'Census Lab Lead',1,0,NULL,NULL,'<p>Open, run and close the lab.</p>',1),
(9000011,'Pop-up Lab Host',0,0,NULL,NULL,'<p>Invite passers-by to take part.</p>',1),
(9000012,'Report Disseminator',0,0,NULL,NULL,'<p>Carry reports to camps.</p>',1),
(9000013,'DataBash Guest',0,0,NULL,NULL,'',1),
(9000014,'Setup Crew',0,0,NULL,NULL,'<p>Lifting and building.</p>',1),
(9000015,'Strike Crew',0,0,NULL,NULL,'<p>Packing and line sweeps.</p>',1),
(9000016,'Trainee',0,0,NULL,NULL,'',1);

CREATE OR REPLACE TEMPORARY TABLE demo_p (type_id INT, idx INT, pos_id INT, slots INT, csp INT, PRIMARY KEY (type_id, idx));
INSERT INTO demo_p VALUES
(9000001,1,9000001,4,4),(9000001,2,9000002,3,3),(9000001,3,9000003,1,6),(9000001,4,9000004,1,4),
(9000002,1,9000005,2,3),(9000002,2,9000006,1,5),
(9000003,1,9000007,6,3),(9000003,2,9000008,1,5),
(9000004,1,9000009,3,2),(9000004,2,9000010,1,3),
(9000005,1,9000011,4,3),(9000005,2,9000004,1,3),
(9000006,1,9000012,8,2),(9000007,1,9000013,12,0),
(9000008,1,9000014,8,4),(9000009,1,9000015,8,4),(9000010,1,9000016,12,0);

INSERT INTO op_shift_position (shift_position_id, shift_name_id, position_type_id, total_slots, wap_points, add_shift_position)
SELECT 9000000 + (type_id - 9000000) * 10 + idx, type_id, pos_id, slots, csp, 1 FROM demo_p;

CREATE OR REPLACE TEMPORARY TABLE demo_t (seq INT PRIMARY KEY, type_id INT, datename VARCHAR(20), hhmm VARCHAR(5), hours INT, canceled INT DEFAULT 0);
INSERT INTO demo_t (seq, type_id, datename, hhmm, hours) VALUES
(1,9000008,'EarlyThur','09:00',6),(2,9000008,'EarlyFri','09:00',6),(3,9000008,'EarlyMan','09:00',6),(4,9000008,'PreSun','09:00',6),
(5,9000010,'Training','10:00',2),(6,9000010,'PreThur','14:00',2),(7,9000010,'OpenSun','09:00',2),(8,9000010,'Tue','09:00',2),
(9,9000001,'PreSat','16:00',4),(10,9000001,'OpenSun','08:00',4),(11,9000001,'OpenSun','12:00',4),(12,9000001,'OpenSun','16:00',4),
(13,9000001,'OpenSun','20:00',4),(14,9000001,'Mon','08:00',4),(15,9000001,'Mon','12:00',4),(16,9000001,'Mon','16:00',4),
(17,9000001,'Tue','10:00',4),(18,9000001,'Tue','14:00',4),(19,9000001,'Tue','18:00',4),(20,9000001,'Wed','10:00',4),
(21,9000001,'Thur','10:00',4),(22,9000001,'Thur','14:00',4),(23,9000001,'Fri','10:00',4),
(24,9000002,'PreFri','09:00',3),(25,9000002,'Mon','09:00',3),(26,9000002,'Tue','09:00',3),(27,9000002,'Wed','09:00',3),(28,9000002,'Thur','09:00',3),
(29,9000003,'Tue','10:00',4),(30,9000003,'Wed','10:00',4),(31,9000003,'Wed','14:00',4),(32,9000003,'Thur','10:00',4),(33,9000003,'Thur','14:00',4),(34,9000003,'Fri','10:00',4),
(35,9000004,'PreSat','15:00',3),(36,9000004,'Mon','11:00',4),(37,9000004,'Mon','15:00',3),(38,9000004,'Tue','11:00',4),(39,9000004,'Tue','15:00',3),
(40,9000004,'Wed','11:00',4),(41,9000004,'Wed','15:00',3),(42,9000004,'Thur','11:00',4),(43,9000004,'Thur','15:00',3),(44,9000004,'Fri','11:00',4),
(45,9000005,'Tue','14:00',3),(46,9000005,'Wed','14:00',3),(47,9000005,'Thur','14:00',3),(48,9000005,'Fri','14:00',3),
(49,9000006,'Fri','12:00',3),(50,9000006,'BurnSat','10:00',3),(51,9000007,'Fri','18:00',4),
(52,9000009,'TempleSun','09:00',6),(53,9000009,'PostMon','09:00',6),(54,9000009,'PostTue','09:00',6);
UPDATE demo_t SET canceled = 1 WHERE seq IN (22, 41);

INSERT INTO op_shift_times
  (shift_times_id, shift_name_id, shift_instance, start_time, end_time, datename, start_date_id, end_date_id,
   meal, notes, canceled, add_shift_time, remove_shift_time)
SELECT 9000000 + t.seq, t.type_id, CONCAT('demo-', t.seq),
  CONCAT(d.date, ' ', t.hhmm, ':00'),
  DATE_FORMAT(CONCAT(d.date, ' ', t.hhmm, ':00') + INTERVAL t.hours HOUR, '%Y-%m-%d %H:%i:%s'),
  d.datename, d.date_id, d.date_id,
  IF(t.hours < 4, '', IF(t.hhmm < '13:00', 'Lunch after', 'Dinner before')),
  IF(t.datename LIKE 'Pre%' OR t.datename LIKE 'Early%', 'Arriving before the gates open needs a Setup Access Pass (SAP).', NULL),
  t.canceled, 1, 0
FROM demo_t t JOIN op_dates d ON d.datename = t.datename;

-- the shift happening right now, for check-in and the lead workflow
SET @s = @now - INTERVAL 30 MINUTE;
INSERT INTO demo_t (seq, type_id, datename, hhmm, hours) VALUES (99, 9000001, @demo_today, DATE_FORMAT(@s, '%H:%i'), 4);
INSERT INTO op_shift_times
  (shift_times_id, shift_name_id, shift_instance, start_time, end_time, datename, start_date_id, end_date_id,
   meal, notes, add_shift_time, remove_shift_time)
SELECT 9000099, 9000001, 'demo-99', DATE_FORMAT(@s, '%Y-%m-%d %H:%i:00'),
  DATE_FORMAT(@s + INTERVAL 4 HOUR, '%Y-%m-%d %H:%i:00'), datename, date_id, date_id,
  'Dinner after', 'Bring water, goggles and a dust mask.', 1, 0
FROM op_dates WHERE date = DATE(@s) LIMIT 1;

INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, sap_points, add_time_position, remove_time_position)
SELECT 9000000 + t.seq * 10 + p.idx, 9000000 + t.seq, p.pos_id, p.slots, p.csp, 1, 0
FROM demo_t t JOIN demo_p p ON p.type_id = t.type_id;

-- what the shift type editor reads: the HH:mm text (as migration 004) and a name per slot
UPDATE op_shift_times SET start_time_text = DATE_FORMAT(start_time, '%H:%i'), end_time_text = DATE_FORMAT(end_time, '%H:%i')
WHERE shift_times_id >= 9000000;
UPDATE op_shift_time_position stp JOIN op_position_type pt ON pt.position_type_id = stp.position_type_id
SET stp.position_alias = pt.position WHERE stp.time_position_id >= 9000000;

-- ---------------------------------------------------------------- sign-ups
-- by shift number: every 4th empty, the next full, the rest about half
INSERT IGNORE INTO op_volunteer_shifts (shiftboard_id, time_position_id, checked_in, add_shift, signed_up_at)
WITH RECURSIVE k (k) AS (SELECT 0 UNION ALL SELECT k + 1 FROM k WHERE k < 19)
SELECT 9000010 + MOD(t.seq * 7 + p.idx * 13 + k.k, 60), 9000000 + t.seq * 10 + p.idx,
  IF(st.start_time < DATE_FORMAT(@now, '%Y-%m-%d %H:%i') AND MOD(k.k + t.seq, 5) <> 4, 1, 0), 1,
  @now - INTERVAL (10 + MOD(t.seq + k.k, 40)) DAY
FROM demo_t t
JOIN demo_p p ON p.type_id = t.type_id
JOIN op_shift_times st ON st.shift_times_id = 9000000 + t.seq
JOIN k ON k.k < CASE MOD(t.seq, 4) WHEN 0 THEN 0 WHEN 1 THEN p.slots ELSE CEIL(p.slots / 2) END
WHERE t.seq <> 99;

INSERT INTO op_volunteer_shifts (shiftboard_id, time_position_id, checked_in, add_shift, signed_up_at) VALUES
-- right now: lead, four samplers (one not here yet), one tamer, the driver
(9000002,9000993,1,1,@now - INTERVAL 20 DAY),
(9000010,9000991,1,1,@now - INTERVAL 19 DAY),(9000011,9000991,1,1,@now - INTERVAL 18 DAY),
(9000012,9000991,0,1,@now - INTERVAL 17 DAY),(9000013,9000992,0,1,@now - INTERVAL 16 DAY),
(9000004,9000994,1,1,@now - INTERVAL 15 DAY),
-- Dusty: training and opening day done, lab and data entry still to come
(9000001,9000051,1,1,@now - INTERVAL 30 DAY),(9000001,9000101,1,1,@now - INTERVAL 30 DAY),
(9000001,9000401,0,1,@now - INTERVAL 30 DAY),(9000001,9000321,0,1,@now - INTERVAL 30 DAY),
(9000002,9000173,0,1,@now - INTERVAL 30 DAY),(9000003,9000382,0,1,@now - INTERVAL 30 DAY),
(9000006,9000302,0,1,@now - INTERVAL 30 DAY)
ON DUPLICATE KEY UPDATE checked_in = VALUES(checked_in);

UPDATE op_volunteer_shifts SET rating = 4, notes = 'Demo note: arrived early and helped set up.'
WHERE shiftboard_id = 9000001 AND time_position_id = 9000101;
UPDATE op_volunteer_shifts SET rating = 3, notes = 'Demo note: good with participants.'
WHERE time_position_id = 9000111 AND checked_in = 1;

UPDATE op_volunteers SET notes = 'Demo note: prefers morning shifts.' WHERE shiftboard_id = 9000001;

-- ---------------------------------------------------------------- lifetime stats
INSERT INTO op_shift_history
  (source, source_id, burn_year, shiftboard_id, playa_name, date, start_time, end_time, hours,
   department, shift_category, shift_name, shift_key, position, csp, checked_in)
WITH RECURSIVE y (y) AS (SELECT 1 UNION ALL SELECT y + 1 FROM y WHERE y < 4),
k (k) AS (SELECT 1 UNION ALL SELECT k + 1 FROM k WHERE k < 3),
who (id) AS (SELECT 9000001 UNION ALL SELECT 9000002)
SELECT 'legacy', who.id * 100 + y.y * 10 + k.k, @year - y.y, who.id, 'Demo',
  MAKEDATE(@year - y.y, 238 + k.k), TIMESTAMP(MAKEDATE(@year - y.y, 238 + k.k), '10:00'),
  TIMESTAMP(MAKEDATE(@year - y.y, 238 + k.k), '14:00'), 4,
  -- department names as etl/shift_history.py writes them; the stats sidebar counts these
  ELT(k.k, 'Sampling', 'OutReach', 'DataEntry'), ELT(k.k, 'Gate Sampling', 'Lab Hosting', 'Data Entry'),
  ELT(k.k, 'Gate Road Sampling', 'Lab Hosting', 'Data Entry'),
  ELT(k.k, 'gate road sampling', 'lab hosting', 'data entry'),
  ELT(k.k, 'Random Sampler', 'Census Lab Host', 'Data Wiz'), ELT(k.k, 4, 2, 3), 1
FROM who, y, k;

-- ---------------------------------------------------------------- SAPs
INSERT INTO op_saps (filename, ticket_id, shiftboard_id, date_id, sap_date, burn_year, status, assigned_email, assigned_at)
WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 12)
SELECT CONCAT('demo-sap-', i, '.pdf'), CONCAT('DEMO', LPAD(i, 4, '0')),
  IF(i <= 7, 9000000 + i, NULL), d.date_id, d.date, @year,
  IF(i <= 4, 'assigned', IF(i <= 7, 'received', 'available')),
  IF(i <= 7, 'demo@example.org', NULL), IF(i <= 7, @now - INTERVAL 9 DAY, NULL)
FROM n JOIN op_dates d ON d.datename = IF(MOD(i, 2) = 0, 'PreWed', 'PreThur');

INSERT INTO op_sap_offbook (email, name, notes, created_at) VALUES
('art.car.helper@example.org', 'Pat Placeholder', 'Delivers the generator', @now),
('photo.crew@example.org', 'Jo Placeholder', 'Photo team, no shifts', @now);

-- ---------------------------------------------------------------- forms
INSERT INTO op_forms (form_id, slug, year, title, intro, questions, decisions, status, opens_at, closes_at, invite_role_ids) VALUES
(9000001, 'demo-interest', @year, 'Volunteer interest survey (demo)',
 'Tell us what you would like to do this year.',
 '[{"id":"areas","type":"checkboxes","label":"Which areas interest you?","options":["Gate sampling","Census Lab","Data entry","Outreach"],"required":true},{"id":"first","type":"yesno","label":"Is this your first year with Census?","required":true},{"id":"notes","type":"textarea","label":"Anything else we should know?"}]',
 NULL, 'published', @now - INTERVAL 10 DAY, @now + INTERVAL 20 DAY, NULL),
(9000002, 'demo-lead', @year, 'Shift lead interest (demo)',
 'Invitation only. Answer by the closing date.',
 '[{"id":"led","type":"yesno","label":"Have you led a shift before?","required":true},{"id":"which","type":"choice","label":"Which shifts could you lead?","options":["Gate","Lab","Data entry"],"required":true},{"id":"comfort","type":"scale","label":"How comfortable are you briefing a team?","help":"1 is not at all, 5 is very"},{"id":"why","type":"textarea","label":"Why do you want to lead?"}]',
 '[{"key":"status","label":"Decision","options":[{"value":"yes","label":"Accept","roleId":92220,"email":true},{"value":"later","label":"Not this year"}]}]',
 'published', @now - INTERVAL 5 DAY, @now + INTERVAL 10 DAY, '[2000050]'),
(9000003, 'demo-exit', @year, 'End of event feedback (demo draft)', 'Draft, not yet open.',
 '[{"id":"best","type":"textarea","label":"What went well?"}]', NULL, 'draft', NULL, NULL, NULL);

INSERT IGNORE INTO op_volunteer_roles (shiftboard_id, role_id, add_role)
SELECT shiftboard_id, 2000050, 1 FROM op_volunteers WHERE shiftboard_id BETWEEN 9000020 AND 9000031;

INSERT INTO op_form_responses (form_id, shiftboard_id, answers, submitted_at)
SELECT 9000002, shiftboard_id,
  JSON_OBJECT('led', IF(MOD(shiftboard_id, 2) = 0, 'Yes', 'No'), 'which', ELT(1 + MOD(shiftboard_id, 3), 'Gate', 'Lab', 'Data entry'),
    'comfort', CAST(1 + MOD(shiftboard_id, 5) AS CHAR), 'why', 'Demo answer: I enjoy helping new people feel ready for their first shift.'),
  @now - INTERVAL 2 DAY
FROM op_volunteers WHERE shiftboard_id BETWEEN 9000020 AND 9000028;

INSERT INTO op_form_responses (form_id, shiftboard_id, answers, submitted_at)
SELECT 9000001, shiftboard_id,
  JSON_OBJECT('areas', JSON_ARRAY(ELT(1 + MOD(shiftboard_id, 4), 'Gate sampling', 'Census Lab', 'Data entry', 'Outreach')), 'first', 'No'),
  @now - INTERVAL 3 DAY
FROM op_volunteers WHERE shiftboard_id BETWEEN 9000010 AND 9000039;

INSERT INTO op_form_decisions (form_id, shiftboard_id, decision_key, value) VALUES
(9000002,9000020,'status','yes'),(9000002,9000021,'status','yes'),(9000002,9000022,'status','later');

-- ---------------------------------------------------------------- training progress
INSERT INTO op_training_quiz_pass (shiftboard_id, course, quiz_id, passed_at) VALUES
(9000001,'random-sampling',100845515,@now - INTERVAL 40 DAY),
(9000001,'random-sampling',100845532,@now - INTERVAL 40 DAY);

-- ---------------------------------------------------------------- content calendar, drafts, mail, QR
INSERT INTO op_content_calendar (entry_id, year, title, checklist_item, owner_id, update_by, release_at, status, notes) VALUES
(9000001, @year + 1, 'Shift sign-up announcement (demo)', NULL, 9000003, @today + INTERVAL 14 DAY, @now + INTERVAL 30 DAY, 'draft', 'Demo row'),
(9000002, @year + 1, 'Arrival and camping email (demo)', NULL, 9000003, @today - INTERVAL 3 DAY, @now + INTERVAL 7 DAY, 'review', 'Demo row, overdue on purpose'),
(9000003, @year + 1, 'Thank you message (demo)', NULL, NULL, NULL, NULL, 'todo', NULL);

INSERT INTO op_drafts (draft_id, path, method, label, before_json, after_json, changed_by, saved_at) VALUES
(9000001, '/api/shifts/categories/9000004', 'PATCH', 'Shift category: Census Lab',
 '{"department":{"name":"Census Lab"},"name":"Census Lab"}',
 '{"department":{"name":"Census Lab"},"name":"Census Lab and Pop-ups"}', 9000003, UTC_TIMESTAMP() - INTERVAL 1 DAY),
(9000002, '/api/shifts/categories/9000005', 'PATCH', 'Shift category: Outreach',
 '{"department":{"name":"Outreach"},"name":"Outreach"}',
 '{"department":{"name":"Outreach"},"name":"Community Outreach"}', 1, UTC_TIMESTAMP());

-- queued rows are parked far in the future so no worker ever tries to send them
INSERT INTO op_email_queue (`to`, reply_to, `from`, subject, body_text, category, enqueued_at, next_attempt_at, sent_at, attempts, state, last_error)
VALUES
('dusty.example@example.org','census@example.org','census@example.org','Your Census shifts (demo)','Demo body','shift-assignment',@now - INTERVAL 2 DAY,@now - INTERVAL 2 DAY,@now - INTERVAL 2 DAY,1,'sent',NULL),
('newbie.example@example.org','census@example.org','census@example.org','Welcome to Census (demo)','Demo body','welcome',@now - INTERVAL 1 DAY,'2037-01-01',NULL,0,'queued',NULL),
('lantern.example@example.org','census@example.org','census@example.org','Shift canceled (demo)','Demo body','shift-canceled',@now - INTERVAL 1 DAY,@now - INTERVAL 1 DAY,NULL,5,'failed','Demo error: mailbox unavailable');

INSERT INTO op_qr_codes (qr_type, filename, subject, payload, settings, purpose, burn_year) VALUES
('link','demo-training-page','Training page','https://example.org/training','{"fgColor":"#000000","bgColor":"#FFFFFF","border":true,"logo":true,"link":"https://example.org/training"}','download',@year),
('text','demo-lab-sign','Lab sign','Census Lab: open 11 to 6','{"fgColor":"#000000","bgColor":"#FFFFFF","border":true,"logo":false,"text":"Census Lab: open 11 to 6"}',NULL,@year);

DROP TEMPORARY TABLE demo_p;
DROP TEMPORARY TABLE demo_t;
