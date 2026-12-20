-- Sumber penjelasan rekomendasi dari layanan AI: "gemini" atau "templat". NULL untuk data lama.
ALTER TABLE `rekomendasi_restock` ADD COLUMN `penjelasan_sumber` VARCHAR(10) NULL;
