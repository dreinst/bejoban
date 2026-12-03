import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

// Satu klien Prisma untuk seluruh proses. Di mode dev, hot reload membuat modul dimuat ulang,
// jadi klien disimpan di globalThis supaya koneksi tidak menumpuk.
const globalUntukPrisma = globalThis as unknown as { prisma?: PrismaClient };

function buatKlien(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi. Salin .env.example jadi .env.");
  return new PrismaClient({ adapter: new PrismaMariaDb(url) });
}

export const db = globalUntukPrisma.prisma ?? buatKlien();

if (process.env.NODE_ENV !== "production") globalUntukPrisma.prisma = db;
