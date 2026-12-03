import "dotenv/config";
import { defineConfig } from "prisma/config";

// DATABASE_URL dibaca dari .env. `prisma generate` tidak butuh koneksi, jadi nilai kosong dibiarkan lolos.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
