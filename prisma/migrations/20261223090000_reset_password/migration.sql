ALTER TABLE "User"
    ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "resetCodeHash" TEXT,
    ADD COLUMN "resetExpiresAt" TIMESTAMP(3);
