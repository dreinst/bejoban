-- Sesi ongkir lewat chat untuk admin (tabel baru, aditif).
CREATE TABLE IF NOT EXISTS "BotOngkirSesi" (
    "chatId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "sampai" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BotOngkirSesi_pkey" PRIMARY KEY ("chatId")
);
