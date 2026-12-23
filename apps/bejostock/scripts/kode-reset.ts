import "dotenv/config";
import { db } from "../src/lib/db";
import { buatKodeReset } from "../src/features/auth/reset-password";

async function main() {
  const username = process.argv[2]?.trim().toLowerCase();
  if (!username) throw new Error("Pemakaian: npx tsx scripts/kode-reset.ts <nama-pengguna>");
  const kode = await buatKodeReset(username);
  if (!kode) throw new Error("Akun aktif tidak ditemukan.");
  console.log(kode);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Gagal membuat kode.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
