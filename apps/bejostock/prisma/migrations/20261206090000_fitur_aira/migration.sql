-- Migration fitur-aira (docs/prd/00-konteks-umum.md bagian 10).
-- Dasarnya hasil `prisma migrate diff`, lalu disusun ulang supaya aman untuk database yang sudah berisi
-- data contoh: kolom wajib baru ditambah sebagai NULL, diisi, baru dijadikan NOT NULL dan UNIQUE.

-- ---------------------------------------------------------------------------
-- Satuan (dibuat lebih dulu karena detail_barang_masuk merujuknya)
-- ---------------------------------------------------------------------------
CREATE TABLE `satuan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(20) NOT NULL,
    `isi_tetap` INTEGER NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `satuan_nama_key`(`nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `satuan` (`nama`, `isi_tetap`) VALUES ('pcs', 1), ('lusin', 12), ('karton', NULL);

CREATE TABLE `produk_satuan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `produk_id` INTEGER NOT NULL,
    `satuan_id` INTEGER NOT NULL,
    `isi` INTEGER NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    INDEX `produk_satuan_satuan_id_idx`(`satuan_id`),
    UNIQUE INDEX `produk_satuan_produk_id_satuan_id_key`(`produk_id`, `satuan_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Setiap produk barang (kategori yang memakai stok) punya satuan pcs isi 1.
INSERT INTO `produk_satuan` (`produk_id`, `satuan_id`, `isi`)
SELECT p.`id`, s.`id`, 1
FROM `produk` p
JOIN `kategori` k ON k.`id` = p.`kategori_id`
JOIN `satuan` s ON s.`nama` = 'pcs'
WHERE k.`pakai_stok` = true;

-- ---------------------------------------------------------------------------
-- Cabang: kode untuk nomor dokumen
-- ---------------------------------------------------------------------------
ALTER TABLE `cabang` ADD COLUMN `kode` VARCHAR(5) NULL;
UPDATE `cabang` SET `kode` = CASE
    WHEN `nama` LIKE '%Karanglo%' THEN 'KRG'
    WHEN `nama` LIKE '%Utama%' OR `nama` LIKE '%Batu%' THEN 'BTU'
    ELSE CONCAT('C', `id`)
END;
ALTER TABLE `cabang` MODIFY `kode` VARCHAR(5) NOT NULL;
CREATE UNIQUE INDEX `cabang_kode_key` ON `cabang`(`kode`);

CREATE TABLE `nomor_urut` (
    `jenis` VARCHAR(5) NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `tanggal` DATE NOT NULL,
    `terakhir` INTEGER NOT NULL DEFAULT 0,

    INDEX `nomor_urut_cabang_id_idx`(`cabang_id`),
    PRIMARY KEY (`jenis`, `cabang_id`, `tanggal`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Kategori: nama unik (collation tabel tidak peka huruf besar)
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX `kategori_nama_key` ON `kategori`(`nama`);

-- ---------------------------------------------------------------------------
-- Detail barang masuk: satuan saat input. Data lama dianggap input per pcs.
-- ---------------------------------------------------------------------------
ALTER TABLE `detail_barang_masuk`
    ADD COLUMN `satuan_id` INTEGER NULL,
    ADD COLUMN `jumlah_satuan` INTEGER NULL,
    ADD COLUMN `isi_satuan` INTEGER NULL,
    ADD COLUMN `harga_beli_satuan` DECIMAL(12, 0) NULL;
UPDATE `detail_barang_masuk`
SET `satuan_id` = (SELECT `id` FROM `satuan` WHERE `nama` = 'pcs'),
    `jumlah_satuan` = `jumlah`,
    `isi_satuan` = 1,
    `harga_beli_satuan` = `harga_beli`;
ALTER TABLE `detail_barang_masuk`
    MODIFY `satuan_id` INTEGER NOT NULL,
    MODIFY `jumlah_satuan` INTEGER NOT NULL,
    MODIFY `isi_satuan` INTEGER NOT NULL,
    MODIFY `harga_beli_satuan` DECIMAL(12, 0) NOT NULL;
CREATE INDEX `detail_barang_masuk_satuan_id_idx` ON `detail_barang_masuk`(`satuan_id`);

-- ---------------------------------------------------------------------------
-- Batch stok: sumber batch (barang masuk, opname, transfer)
-- ---------------------------------------------------------------------------
ALTER TABLE `batch_stok` DROP FOREIGN KEY `batch_stok_detail_barang_masuk_id_fkey`;
ALTER TABLE `batch_stok`
    ADD COLUMN `opname_id` INTEGER NULL,
    ADD COLUMN `sumber` ENUM('barang_masuk', 'opname', 'transfer') NOT NULL DEFAULT 'barang_masuk',
    MODIFY `detail_barang_masuk_id` INTEGER NULL;
CREATE INDEX `batch_stok_opname_id_idx` ON `batch_stok`(`opname_id`);

-- ---------------------------------------------------------------------------
-- Pengajuan harga
-- ---------------------------------------------------------------------------
ALTER TABLE `pengajuan_harga`
    ADD COLUMN `catatan_keputusan` TEXT NULL,
    ADD COLUMN `dibuat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `tipe` ENUM('restock', 'diskon', 'ubah_batch') NOT NULL;
CREATE INDEX `pengajuan_harga_status_dibuat_idx` ON `pengajuan_harga`(`status`, `dibuat`);

-- ---------------------------------------------------------------------------
-- Tinjauan transaksi
-- ---------------------------------------------------------------------------
CREATE TABLE `tinjauan_transaksi` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `jenis` ENUM('diskon', 'void', 'susulan', 'transfer') NOT NULL,
    `transaksi_id` INTEGER NULL,
    `transfer_id` INTEGER NULL,
    `nilai` DECIMAL(12, 0) NULL,
    `ringkasan` VARCHAR(200) NOT NULL,
    `status` ENUM('belum_ditinjau', 'ditinjau', 'ditandai') NOT NULL DEFAULT 'belum_ditinjau',
    `catatan` TEXT NULL,
    `peninjau_id` INTEGER NULL,
    `dibuat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ditinjau` DATETIME(3) NULL,

    INDEX `tinjauan_transaksi_status_dibuat_idx`(`status`, `dibuat`),
    INDEX `tinjauan_transaksi_transfer_id_idx`(`transfer_id`),
    INDEX `tinjauan_transaksi_peninjau_id_idx`(`peninjau_id`),
    UNIQUE INDEX `tinjauan_transaksi_jenis_transaksi_id_key`(`jenis`, `transaksi_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Stok opname: nomor dokumen dan catatan owner
-- ---------------------------------------------------------------------------
ALTER TABLE `stok_opname`
    ADD COLUMN `catatan_owner` TEXT NULL,
    ADD COLUMN `nomor` VARCHAR(30) NULL;
-- Opname lama diberi nomor sementara berdasarkan id supaya tetap unik.
UPDATE `stok_opname` SET `nomor` = CONCAT('OP-LAMA-', LPAD(`id`, 6, '0'));
ALTER TABLE `stok_opname` MODIFY `nomor` VARCHAR(30) NOT NULL;
CREATE UNIQUE INDEX `stok_opname_nomor_key` ON `stok_opname`(`nomor`);

-- Alasan selisih: teks bebas menjadi pilihan tetap. Teks lama dipindah ke keterangan.
ALTER TABLE `detail_opname` ADD COLUMN `keterangan_selisih` VARCHAR(200) NULL;
UPDATE `detail_opname`
SET `keterangan_selisih` = LEFT(`alasan_selisih`, 200),
    `alasan_selisih` = CASE
        WHEN LOWER(`alasan_selisih`) IN ('rusak', 'hilang', 'salah_catat') THEN LOWER(`alasan_selisih`)
        ELSE NULL
    END
WHERE `alasan_selisih` IS NOT NULL;
ALTER TABLE `detail_opname` MODIFY `alasan_selisih` ENUM('rusak', 'hilang', 'salah_catat') NULL;

-- ---------------------------------------------------------------------------
-- Foreign key
-- ---------------------------------------------------------------------------
ALTER TABLE `nomor_urut` ADD CONSTRAINT `nomor_urut_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `produk_satuan` ADD CONSTRAINT `produk_satuan_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `produk_satuan` ADD CONSTRAINT `produk_satuan_satuan_id_fkey` FOREIGN KEY (`satuan_id`) REFERENCES `satuan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `detail_barang_masuk` ADD CONSTRAINT `detail_barang_masuk_satuan_id_fkey` FOREIGN KEY (`satuan_id`) REFERENCES `satuan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `batch_stok` ADD CONSTRAINT `batch_stok_detail_barang_masuk_id_fkey` FOREIGN KEY (`detail_barang_masuk_id`) REFERENCES `detail_barang_masuk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `batch_stok` ADD CONSTRAINT `batch_stok_opname_id_fkey` FOREIGN KEY (`opname_id`) REFERENCES `stok_opname`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `tinjauan_transaksi` ADD CONSTRAINT `tinjauan_transaksi_transaksi_id_fkey` FOREIGN KEY (`transaksi_id`) REFERENCES `transaksi`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `tinjauan_transaksi` ADD CONSTRAINT `tinjauan_transaksi_transfer_id_fkey` FOREIGN KEY (`transfer_id`) REFERENCES `transfer_stok`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `tinjauan_transaksi` ADD CONSTRAINT `tinjauan_transaksi_peninjau_id_fkey` FOREIGN KEY (`peninjau_id`) REFERENCES `pengguna`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
