import type { DetailGalatHttp, MasukanGalatHttp } from "../galat-http";

async function simpan(input: MasukanGalatHttp) {
  const { db } = await import("@/lib/db");
  const { status, kode, metode, jalur, pesan, hulu, durasiMs, cabangId, penggunaId } = input;
  const detail: DetailGalatHttp = {
    status, kode, metode, jalur: jalur.split(/[?#]/, 1)[0], pesan: Array.from(pesan).slice(0, 200).join(""),
    hulu, durasiMs, cabangId, jumlah: 1, idPermintaan: crypto.randomUUID(),
  };
  await db.logAktivitas.create({ data: { penggunaId, aksi: "galat_http", entitas: "http", detail } });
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
