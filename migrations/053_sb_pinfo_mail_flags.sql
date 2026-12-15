-- Google Groups sync: Shiftboard's "Receives Email" / "Receives Notifications"
-- (Yes/No) per profile. For people not in the app, either = 'No' keeps them off
-- the Census Google Groups (Mew 2026-12-14). Refreshed on the current row by
-- etl_sb_pinfo.py; older profiles are seeded once from the legacy
-- shiftboard_pinfo (RXEmail / RXNotify), off-repo.
ALTER TABLE sb_pinfo
  ADD COLUMN receives_email VARCHAR(8) NULL,
  ADD COLUMN receives_notifications VARCHAR(8) NULL;
