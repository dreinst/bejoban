import { createHash } from "node:crypto";
import { isIP } from "node:net";
import type { DetailGalatHttp, MasukanGalatHttp } from "../galat-http";

import { bacaToken, NAMA_COOKIE } from "@/features/auth/token";
import { alasanTolakAkun, sesiMasihSesuai } from "@/features/auth/peran";

export async function ambilSesi() {
  const { cookies } = await import("next/headers");
  const token = await bacaToken((await cookies()).get(NAMA_COOKIE)?.value);
  if (token.status !== "sah") return null;
  const { db } = await import("@/lib/db");
  const akun = await db.pengguna.findUnique({
    where: { id: token.isi.uid }, select: { peran: true, cabangId: true, aktif: true },
  });
  if (!akun || alasanTolakAkun(akun) || !sesiMasihSesuai(token.isi, akun)) return null;
  return token.isi;
}

type Lipatan = { sampai: number; id: number | Promise<number> };
const lipatan = new Map<string, Lipatan>();

/** Segmen id yang salah format pun tidak boleh memuat isian mentah di log. */
export function normalkanJalur(jalur: string) {
  return jalur.split(/[?#]/, 1)[0].replace(/\/$/, "")
    .replace(/\/(barang-masuk|transaksi|kategori|opname|item|pengguna|produk|satuan|pengajuan|tinjauan)\/(?!ringkasan(?:\/|$)|kode-berikutnya(?:\/|$))[^/]+/g, "/$1/:id")
    .replace(/\/(?:\d+|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})(?=\/|$)/gi, "/:id");
}

async function simpan(input: MasukanGalatHttp) {
  const { db } = await import("@/lib/db");
  const { status, kode, metode, pesan, hulu, durasiMs, cabangId, penggunaId, ip } = input;
  const jalur = normalkanJalur(input.jalur);
  const pelaku = penggunaId ?? (ip && isIP(ip) ? createHash("sha256").update(ip).digest("hex") : null);
  const kunci = JSON.stringify([pelaku, metode, jalur, status]);
  const kini = Date.now();
  // Urutan penyisipan mengikuti waktu kejadian pertama. Batasi memori saat IP berganti-ganti.
  for (const [nama, entri] of lipatan) {
    if (entri.sampai > kini) break;
    lipatan.delete(nama);
  }
  const lama = lipatan.get(kunci);
  if (lama) {
    const id = await lama.id;
    await db.$executeRaw`
      UPDATE log_aktivitas
      SET detail = JSON_SET(detail, '$.jumlah', CAST(detail->>'$.jumlah' AS UNSIGNED) + 1)
      WHERE id = ${id} AND aksi = 'galat_http'`;
    return;
  }

  const detail: DetailGalatHttp = {
    status, kode, metode, jalur, pesan: Array.from(pesan).slice(0, 200).join(""),
    hulu, durasiMs, cabangId, jumlah: 1, idPermintaan: crypto.randomUUID(),
  };
  // Bagikan hasil INSERT sebelum menunggu supaya permintaan serentak menambah baris yang sama.
  const baru: Lipatan = {
    sampai: kini + 60_000,
    id: db.logAktivitas.create({
      data: { penggunaId, aksi: "galat_http", entitas: "http", detail }, select: { id: true },
    }).then((r) => r.id),
  };
  if (lipatan.size >= 4096) lipatan.delete(lipatan.keys().next().value!);
  lipatan.set(kunci, baru);
  try {
    baru.id = await baru.id;
  } catch {
    if (lipatan.get(kunci) === baru) lipatan.delete(kunci);
  }
}

/** Tulis langsung ke basis data agar kegagalan pencatatan tidak memanggil rute log lagi. */
export async function catatGalatHttp(input: MasukanGalatHttp): Promise<void> {
  let pewaktu: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      simpan(input),
      new Promise<void>((selesai) => { pewaktu = setTimeout(selesai, 500); }),
    ]);
  } catch {
    // Respons asli tetap dikirim walaupun basis data tidak tersedia.
  } finally {
    clearTimeout(pewaktu);
  }
}
