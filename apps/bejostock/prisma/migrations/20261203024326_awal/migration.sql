-- CreateTable
CREATE TABLE `cabang` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(60) NOT NULL,
    `alamat` TEXT NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pengguna` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cabang_id` INTEGER NULL,
    `username` VARCHAR(40) NOT NULL,
    `password_hash` VARCHAR(100) NOT NULL,
    `peran` ENUM('admin', 'owner') NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `pengguna_username_key`(`username`),
    INDEX `pengguna_cabang_id_idx`(`cabang_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kategori` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(40) NOT NULL,
    `tipe` ENUM('barang', 'jasa') NOT NULL,
    `pakai_stok` BOOLEAN NOT NULL DEFAULT true,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `produk` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kode` VARCHAR(30) NOT NULL,
    `nama` VARCHAR(120) NOT NULL,
    `kategori_id` INTEGER NOT NULL,
    `merek` VARCHAR(60) NULL,
    `ukuran` VARCHAR(40) NULL,
    `harga_acuan` DECIMAL(12, 0) NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `barcode` VARCHAR(40) NULL,

    UNIQUE INDEX `produk_kode_key`(`kode`),
    UNIQUE INDEX `produk_barcode_key`(`barcode`),
    INDEX `produk_kategori_id_idx`(`kategori_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stok_cabang` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `produk_id` INTEGER NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `jumlah` INTEGER NOT NULL DEFAULT 0,
    `batas_minimum` INTEGER NOT NULL DEFAULT 0,
    `diperbarui` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `stok_cabang_cabang_id_idx`(`cabang_id`),
    UNIQUE INDEX `stok_cabang_produk_id_cabang_id_key`(`produk_id`, `cabang_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `barang_masuk` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nomor_penerimaan` VARCHAR(30) NOT NULL,
    `pemasok` VARCHAR(100) NOT NULL,
    `jenis_pemasok` ENUM('distributor', 'rekanan') NOT NULL,
    `pengguna_id` INTEGER NOT NULL,
    `tanggal_pesan` DATE NULL,
    `tanggal_terima` DATETIME(3) NOT NULL,

    UNIQUE INDEX `barang_masuk_nomor_penerimaan_key`(`nomor_penerimaan`),
    INDEX `barang_masuk_pengguna_id_idx`(`pengguna_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `detail_barang_masuk` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `barang_masuk_id` INTEGER NOT NULL,
    `produk_id` INTEGER NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `jumlah` INTEGER NOT NULL,
    `harga_beli` DECIMAL(12, 0) NOT NULL,
    `harga_jual` DECIMAL(12, 0) NOT NULL,

    INDEX `detail_barang_masuk_barang_masuk_id_idx`(`barang_masuk_id`),
    INDEX `detail_barang_masuk_produk_id_idx`(`produk_id`),
    INDEX `detail_barang_masuk_cabang_id_idx`(`cabang_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `batch_stok` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `detail_barang_masuk_id` INTEGER NOT NULL,
    `produk_id` INTEGER NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `harga_beli` DECIMAL(12, 0) NOT NULL,
    `harga_jual` DECIMAL(12, 0) NOT NULL,
    `jumlah_awal` INTEGER NOT NULL,
    `sisa` INTEGER NOT NULL,
    `tanggal_masuk` DATETIME(3) NOT NULL,

    INDEX `batch_stok_produk_id_cabang_id_tanggal_masuk_idx`(`produk_id`, `cabang_id`, `tanggal_masuk`),
    INDEX `batch_stok_detail_barang_masuk_id_idx`(`detail_barang_masuk_id`),
    INDEX `batch_stok_cabang_id_idx`(`cabang_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `buku_stok` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `produk_id` INTEGER NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `batch_id` INTEGER NULL,
    `tipe` ENUM('jual', 'masuk', 'opname', 'transfer', 'void') NOT NULL,
    `perubahan` INTEGER NOT NULL,
    `saldo_akhir` INTEGER NOT NULL,
    `ref_id` VARCHAR(40) NULL,
    `waktu` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `buku_stok_produk_id_cabang_id_waktu_idx`(`produk_id`, `cabang_id`, `waktu`),
    INDEX `buku_stok_cabang_id_idx`(`cabang_id`),
    INDEX `buku_stok_batch_id_idx`(`batch_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transfer_stok` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `produk_id` INTEGER NOT NULL,
    `cabang_asal_id` INTEGER NOT NULL,
    `cabang_tujuan_id` INTEGER NOT NULL,
    `jumlah` INTEGER NOT NULL,
    `waktu` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `transfer_stok_produk_id_idx`(`produk_id`),
    INDEX `transfer_stok_cabang_asal_id_idx`(`cabang_asal_id`),
    INDEX `transfer_stok_cabang_tujuan_id_idx`(`cabang_tujuan_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transaksi` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nomor` VARCHAR(30) NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `pengguna_id` INTEGER NOT NULL,
    `channel` ENUM('toko', 'whatsapp') NOT NULL,
    `metode_bayar` ENUM('tunai', 'qris', 'debit') NOT NULL,
    `total` DECIMAL(12, 0) NOT NULL,
    `status` ENUM('selesai', 'void') NOT NULL DEFAULT 'selesai',
    `alasan_void` TEXT NULL,
    `idempotency_key` CHAR(36) NOT NULL,
    `waktu_transaksi` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `transaksi_nomor_key`(`nomor`),
    UNIQUE INDEX `transaksi_idempotency_key_key`(`idempotency_key`),
    INDEX `transaksi_cabang_id_waktu_transaksi_idx`(`cabang_id`, `waktu_transaksi`),
    INDEX `transaksi_pengguna_id_idx`(`pengguna_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `detail_transaksi` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaksi_id` INTEGER NOT NULL,
    `produk_id` INTEGER NOT NULL,
    `batch_id` INTEGER NULL,
    `jumlah` INTEGER NOT NULL,
    `harga_satuan` DECIMAL(12, 0) NOT NULL,
    `harga_asli` DECIMAL(12, 0) NOT NULL,
    `diskon` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `subtotal` DECIMAL(12, 0) NOT NULL,
    `pengajuan_harga_id` INTEGER NULL,

    INDEX `detail_transaksi_transaksi_id_idx`(`transaksi_id`),
    INDEX `detail_transaksi_produk_id_idx`(`produk_id`),
    INDEX `detail_transaksi_batch_id_idx`(`batch_id`),
    INDEX `detail_transaksi_pengajuan_harga_id_idx`(`pengajuan_harga_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pengajuan_harga` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tipe` ENUM('restock', 'diskon') NOT NULL,
    `produk_id` INTEGER NOT NULL,
    `batch_id` INTEGER NULL,
    `detail_transaksi_id` INTEGER NULL,
    `pengaju_id` INTEGER NOT NULL,
    `penyetuju_id` INTEGER NULL,
    `harga_lama` DECIMAL(12, 0) NOT NULL,
    `harga_baru` DECIMAL(12, 0) NOT NULL,
    `alasan` TEXT NOT NULL,
    `status` ENUM('menunggu', 'disetujui', 'ditolak') NOT NULL DEFAULT 'menunggu',
    `diputuskan` DATETIME(3) NULL,

    INDEX `pengajuan_harga_produk_id_idx`(`produk_id`),
    INDEX `pengajuan_harga_batch_id_idx`(`batch_id`),
    INDEX `pengajuan_harga_detail_transaksi_id_idx`(`detail_transaksi_id`),
    INDEX `pengajuan_harga_pengaju_id_idx`(`pengaju_id`),
    INDEX `pengajuan_harga_penyetuju_id_idx`(`penyetuju_id`),
    INDEX `pengajuan_harga_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `riwayat_harga` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `produk_id` INTEGER NOT NULL,
    `harga` DECIMAL(12, 0) NOT NULL,
    `berlaku_mulai` DATETIME(3) NOT NULL,

    INDEX `riwayat_harga_produk_id_berlaku_mulai_idx`(`produk_id`, `berlaku_mulai`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `peringatan_stok` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `stok_cabang_id` INTEGER NOT NULL,
    `jumlah_saat_itu` INTEGER NOT NULL,
    `status` ENUM('aktif', 'ditutup') NOT NULL DEFAULT 'aktif',
    `dibuat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ditutup` DATETIME(3) NULL,

    INDEX `peringatan_stok_stok_cabang_id_status_idx`(`stok_cabang_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stok_opname` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cabang_id` INTEGER NOT NULL,
    `penginput_id` INTEGER NOT NULL,
    `status` ENUM('DRAFT', 'SUBMITTED', 'FINALIZED') NOT NULL DEFAULT 'DRAFT',
    `tanggal` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `submitted_at` DATETIME(3) NULL,
    `finalized_at` DATETIME(3) NULL,
    `finalized_by` INTEGER NULL,

    INDEX `stok_opname_cabang_id_idx`(`cabang_id`),
    INDEX `stok_opname_penginput_id_idx`(`penginput_id`),
    INDEX `stok_opname_finalized_by_idx`(`finalized_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `detail_opname` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `opname_id` INTEGER NOT NULL,
    `produk_id` INTEGER NOT NULL,
    `stok_sistem` INTEGER NOT NULL,
    `stok_fisik` INTEGER NOT NULL,
    `selisih` INTEGER NOT NULL,
    `alasan_selisih` TEXT NULL,
    `stock_before_adjustment` INTEGER NULL,

    INDEX `detail_opname_opname_id_idx`(`opname_id`),
    INDEX `detail_opname_produk_id_idx`(`produk_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rekomendasi_restock` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `produk_id` INTEGER NOT NULL,
    `cabang_id` INTEGER NOT NULL,
    `prediksi_kebutuhan` INTEGER NOT NULL,
    `saran_jumlah` INTEGER NOT NULL,
    `saran_tanggal` DATE NOT NULL,
    `penjelasan_ai` TEXT NULL,
    `status` ENUM('baru', 'diketahui', 'dipesan', 'diabaikan') NOT NULL DEFAULT 'baru',

    INDEX `rekomendasi_restock_produk_id_cabang_id_idx`(`produk_id`, `cabang_id`),
    INDEX `rekomendasi_restock_cabang_id_idx`(`cabang_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `log_aktivitas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pengguna_id` INTEGER NOT NULL,
    `aksi` VARCHAR(60) NOT NULL,
    `entitas` VARCHAR(40) NOT NULL,
    `detail` JSON NULL,
    `waktu` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `log_aktivitas_pengguna_id_waktu_idx`(`pengguna_id`, `waktu`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kalender` (
    `tanggal` DATE NOT NULL,
    `libur_nasional` BOOLEAN NOT NULL DEFAULT false,
    `libur_sekolah` BOOLEAN NOT NULL DEFAULT false,
    `menjelang_libur` BOOLEAN NOT NULL DEFAULT false,
    `keterangan` VARCHAR(100) NULL,

    PRIMARY KEY (`tanggal`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `pengguna` ADD CONSTRAINT `pengguna_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `produk` ADD CONSTRAINT `produk_kategori_id_fkey` FOREIGN KEY (`kategori_id`) REFERENCES `kategori`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stok_cabang` ADD CONSTRAINT `stok_cabang_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stok_cabang` ADD CONSTRAINT `stok_cabang_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `barang_masuk` ADD CONSTRAINT `barang_masuk_pengguna_id_fkey` FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_barang_masuk` ADD CONSTRAINT `detail_barang_masuk_barang_masuk_id_fkey` FOREIGN KEY (`barang_masuk_id`) REFERENCES `barang_masuk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_barang_masuk` ADD CONSTRAINT `detail_barang_masuk_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_barang_masuk` ADD CONSTRAINT `detail_barang_masuk_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_stok` ADD CONSTRAINT `batch_stok_detail_barang_masuk_id_fkey` FOREIGN KEY (`detail_barang_masuk_id`) REFERENCES `detail_barang_masuk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_stok` ADD CONSTRAINT `batch_stok_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_stok` ADD CONSTRAINT `batch_stok_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `buku_stok` ADD CONSTRAINT `buku_stok_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `buku_stok` ADD CONSTRAINT `buku_stok_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `buku_stok` ADD CONSTRAINT `buku_stok_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `batch_stok`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transfer_stok` ADD CONSTRAINT `transfer_stok_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transfer_stok` ADD CONSTRAINT `transfer_stok_cabang_asal_id_fkey` FOREIGN KEY (`cabang_asal_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transfer_stok` ADD CONSTRAINT `transfer_stok_cabang_tujuan_id_fkey` FOREIGN KEY (`cabang_tujuan_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaksi` ADD CONSTRAINT `transaksi_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaksi` ADD CONSTRAINT `transaksi_pengguna_id_fkey` FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_transaksi` ADD CONSTRAINT `detail_transaksi_transaksi_id_fkey` FOREIGN KEY (`transaksi_id`) REFERENCES `transaksi`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_transaksi` ADD CONSTRAINT `detail_transaksi_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_transaksi` ADD CONSTRAINT `detail_transaksi_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `batch_stok`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_transaksi` ADD CONSTRAINT `detail_transaksi_pengajuan_harga_id_fkey` FOREIGN KEY (`pengajuan_harga_id`) REFERENCES `pengajuan_harga`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `pengajuan_harga` ADD CONSTRAINT `pengajuan_harga_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pengajuan_harga` ADD CONSTRAINT `pengajuan_harga_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `batch_stok`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pengajuan_harga` ADD CONSTRAINT `pengajuan_harga_detail_transaksi_id_fkey` FOREIGN KEY (`detail_transaksi_id`) REFERENCES `detail_transaksi`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `pengajuan_harga` ADD CONSTRAINT `pengajuan_harga_pengaju_id_fkey` FOREIGN KEY (`pengaju_id`) REFERENCES `pengguna`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pengajuan_harga` ADD CONSTRAINT `pengajuan_harga_penyetuju_id_fkey` FOREIGN KEY (`penyetuju_id`) REFERENCES `pengguna`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `riwayat_harga` ADD CONSTRAINT `riwayat_harga_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `peringatan_stok` ADD CONSTRAINT `peringatan_stok_stok_cabang_id_fkey` FOREIGN KEY (`stok_cabang_id`) REFERENCES `stok_cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stok_opname` ADD CONSTRAINT `stok_opname_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stok_opname` ADD CONSTRAINT `stok_opname_penginput_id_fkey` FOREIGN KEY (`penginput_id`) REFERENCES `pengguna`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stok_opname` ADD CONSTRAINT `stok_opname_finalized_by_fkey` FOREIGN KEY (`finalized_by`) REFERENCES `pengguna`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_opname` ADD CONSTRAINT `detail_opname_opname_id_fkey` FOREIGN KEY (`opname_id`) REFERENCES `stok_opname`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_opname` ADD CONSTRAINT `detail_opname_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rekomendasi_restock` ADD CONSTRAINT `rekomendasi_restock_produk_id_fkey` FOREIGN KEY (`produk_id`) REFERENCES `produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rekomendasi_restock` ADD CONSTRAINT `rekomendasi_restock_cabang_id_fkey` FOREIGN KEY (`cabang_id`) REFERENCES `cabang`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `log_aktivitas` ADD CONSTRAINT `log_aktivitas_pengguna_id_fkey` FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma belum mendukung CHECK di skema, jadi ditulis di sini.
-- Sisa batch tidak boleh negatif (aturan FIFO).
ALTER TABLE `batch_stok` ADD CONSTRAINT `chk_batch_stok_sisa` CHECK (`sisa` >= 0);
