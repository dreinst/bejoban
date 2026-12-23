ALTER TABLE `transaksi`
  ADD COLUMN `nomor_manual` VARCHAR(40) NULL,
  ADD COLUMN `alasan_susulan` VARCHAR(100) NULL,
  ADD COLUMN `dicatat_pada` DATETIME(3) NULL;

CREATE UNIQUE INDEX `transaksi_cabang_id_nomor_manual_key` ON `transaksi`(`cabang_id`, `nomor_manual`);
