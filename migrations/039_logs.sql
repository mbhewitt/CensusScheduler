-- #730 / #732, roadmap item 9 (Mew 2026-11-29): an event log for things that
-- are not data changes (data changes stay in the system-versioned history).
-- Read by SuperAdmins only on /logs. Times are UTC. Purged by the app itself
-- (lib/accessLog.ts, hourly): access 2 months, telemetry 1 month.

-- Device in both tables = the tablet's number (C-07) when it was provisioned
-- with one, else its random id. The number rides in the signed device cookie.
ALTER TABLE op_provision_tokens ADD COLUMN IF NOT EXISTS label VARCHAR(16) NULL;

-- Every request (minus static files and keep-alive pings): who, what, how it
-- went. The query string is never stored (it can carry tokens).
CREATE TABLE IF NOT EXISTS op_access_log (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  at            DATETIME(3) NOT NULL,
  method        VARCHAR(8) NOT NULL,
  path          VARCHAR(255) NOT NULL,
  status        SMALLINT NOT NULL,
  ms            INT NOT NULL,
  shiftboard_id BIGINT NULL,
  device        VARCHAR(32) NULL,
  ip            VARCHAR(45) NULL,
  user_agent    VARCHAR(255) NULL,
  KEY idx_access_at (at),
  KEY idx_access_person (shiftboard_id, at),
  KEY idx_access_device (device, at)
);

-- Browser-side problems (Mew: errors and slow responses): JS errors, failed
-- or slow requests, slow page loads. Sent only by logged-in browsers and
-- provisioned tablets.
CREATE TABLE IF NOT EXISTS op_telemetry (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  at            DATETIME(3) NOT NULL,
  kind          VARCHAR(16) NOT NULL,
  page          VARCHAR(255) NOT NULL,
  target        VARCHAR(255) NULL,
  status        SMALLINT NULL,
  ms            INT NULL,
  message       VARCHAR(500) NULL,
  shiftboard_id BIGINT NULL,
  device        VARCHAR(32) NULL,
  user_agent    VARCHAR(255) NULL,
  KEY idx_telemetry_at (at),
  KEY idx_telemetry_kind (kind, at)
);
