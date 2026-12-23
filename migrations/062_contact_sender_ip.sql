-- #852: the contact form limits repeats per network address by counting its
-- recent rows
ALTER TABLE op_messages ADD COLUMN IF NOT EXISTS ip VARCHAR(45) NULL;
