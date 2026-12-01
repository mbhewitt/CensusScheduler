-- #414: which app roles the Discord role-sync bot mirrors. Admins flip it on
-- the Roles page; /api/cron/discord-roles serves the flagged roles and every
-- linked volunteer's flagged roles. What the bot does with them is Chipper's.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_roles
  ADD COLUMN discord BOOLEAN NOT NULL DEFAULT false AFTER display;
