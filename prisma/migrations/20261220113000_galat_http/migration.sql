-- Pertahankan relasi akun lama dan izinkan galat sebelum pengguna masuk.
ALTER TABLE `log_aktivitas`
    MODIFY `pengguna_id` INTEGER NULL,
    ADD INDEX `log_aktivitas_aksi_waktu_idx` (`aksi`, `waktu`);
