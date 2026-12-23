ALTER TABLE `pengguna`
    ADD COLUMN `session_version` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `reset_code_hash` CHAR(64) NULL,
    ADD COLUMN `reset_expires_at` DATETIME(3) NULL;
