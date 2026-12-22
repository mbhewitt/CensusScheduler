-- #702 (variant b): a resource in one person's hands until they bring it back.
-- Rows are kept after the return. Idempotent.
CREATE TABLE IF NOT EXISTS op_resource_checkouts (
  checkout_id BIGINT NOT NULL AUTO_INCREMENT,
  resource_id BIGINT NOT NULL,
  shiftboard_id BIGINT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  out_at DATETIME NOT NULL,
  returned_at DATETIME NULL,
  changed_by BIGINT NULL,
  PRIMARY KEY (checkout_id),
  KEY ix_checkout_resource (resource_id, returned_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin WITH SYSTEM VERSIONING;
