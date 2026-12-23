-- Tambahan untuk dashboard forecasting dan restock (fitur Andrew).
-- model_forecast: satu baris per hasil latih model (akurasi WAPE dan MAPE). prediksi_mingguan: deret aktual dan
-- prediksi per minggu untuk grafik. Kolom baru rekomendasi_restock: dasar hitung saran pesan.
-- Struktur ini sementara, menunggu keputusan DS dan AE.

-- AlterTable
ALTER TABLE `rekomendasi_restock` ADD COLUMN `dibuat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `diperbarui` DATETIME(3) NULL,
    ADD COLUMN `lead_time_hari` INTEGER NULL,
    ADD COLUMN `model_id` INTEGER NULL,
    ADD COLUMN `rata_mingguan` DECIMAL(10, 2) NULL,
    ADD COLUMN `safety_stock` INTEGER NULL;

-- CreateTable
CREATE TABLE `model_forecast` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `versi` VARCHAR(40) NOT NULL,
    `dilatih_pada` DATETIME(3) NOT NULL,
    `wape` DECIMAL(5, 2) NULL,
    `mape` DECIMAL(5, 2) NULL,
    `wape_baseline` DECIMAL(5, 2) NULL,
    `horizon_minggu` INTEGER NOT NULL DEFAULT 12,
    `contoh` BOOLEAN NOT NULL DEFAULT false,
    `catatan` TEXT NULL,
    `dibuat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `model_forecast_versi_key`(`versi`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prediksi_mingguan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `model_id` INTEGER NOT NULL,
    `produk_id` INTEGER NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `minggu` DATE NOT NULL,
    `aktual` INTEGER NULL,
    `prediksi` DECIMAL(10, 2) NULL,
    `batas_bawah` DECIMAL(10, 2) NULL,
    `batas_atas` DECIMAL(10, 2) NULL,

    INDEX `prediksi_mingguan_produk_id_cabang_id_minggu_idx`(`produk_id`, `cabang_id`, `minggu`),
    INDEX `prediksi_mingguan_cabang_id_idx`(`cabang_id`),
    UNIQUE INDEX `prediksi_mingguan_model_id_produk_id_cabang_id_minggu_key`(`model_id`, `produk_id`, `cabang_id`, `minggu`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `rekomendasi_restock_model_id_idx` ON `rekomendasi_restock`(`model_id`);

-- AddForeignKey
ALTER TABLE `rekomendasi_restock` ADD CONSTRAINT `rekomendasi_restock_model_id_fkey` FOREIGN KEY (`model_id`) REFERENCES `model_forecast`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prediksi_mingguan` ADD CONSTRAINT `prediksi_mingguan_model_id_fkey` FOREIGN KEY (`model_id`) REFERENCES `model_forecast`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prediksi_mingguan` ADD CONSTRAINT `prediksi_mingguan_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prediksi_mingguan` ADD CONSTRAINT `prediksi_mingguan_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
