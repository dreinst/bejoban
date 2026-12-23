import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

const hashKode = (kode: string) => createHash("sha256").update(kode).digest("hex");

export async function buatKodeReset(username: string) {
  const kode = randomBytes(24).toString("base64url");
  const hasil = await db.pengguna.updateMany({
    where: { username, aktif: true },
    data: { resetCodeHash: hashKode(kode), resetExpiresAt: new Date(Date.now() + 30 * 60_000) },
  });
  return hasil.count ? kode : null;
}

export async function pakaiKodeReset(username: string, kode: string, sandi: string) {
  if (!username || username.length > 40 || !/^[\w-]{32}$/.test(kode)) return null;
  const resetCodeHash = hashKode(kode);
  const akun = await db.pengguna.findUnique({ where: { username } });
  if (!akun?.aktif || akun.resetCodeHash !== resetCodeHash || !akun.resetExpiresAt || akun.resetExpiresAt <= new Date()) return null;

  const passwordHash = await bcrypt.hash(sandi, 10);
  const hasil = await db.pengguna.updateMany({
    where: { id: akun.id, aktif: true, resetCodeHash, resetExpiresAt: { gt: new Date() } },
    data: { passwordHash, resetCodeHash: null, resetExpiresAt: null, sessionVersion: { increment: 1 } },
  });
  return hasil.count ? akun.id : null;
}
