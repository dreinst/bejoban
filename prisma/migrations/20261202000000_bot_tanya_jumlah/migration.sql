-- Chatbot: topik percakapan (ukuran, pilihan yang ditawarkan, jumlah, tahap, kedaluwarsa). Aditif, tabel lain tidak diubah.

-- AlterTable
ALTER TABLE "BotConversation" ADD COLUMN "topikUkuran" TEXT NOT NULL DEFAULT '',
ADD COLUMN "topikMerek" TEXT NOT NULL DEFAULT '',
ADD COLUMN "topikJumlah" INTEGER,
ADD COLUMN "topikTahap" TEXT NOT NULL DEFAULT '',
ADD COLUMN "topikSampai" TIMESTAMP(3);
