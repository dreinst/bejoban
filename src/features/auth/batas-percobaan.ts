/**
 * Pembatas percobaan masuk: 5 kali salah dalam 15 menit mengunci percobaan selama 5 menit (catatan Figma Kelompok 1).
 *
 * Disimpan di memori proses. Cukup untuk satu proses Node di VPS. Kalau nanti aplikasi berjalan di beberapa
 * proses atau serverless, pindahkan ke tabel atau Redis tanpa mengubah pemanggilnya.
 */

export const MAKS_GAGAL = 5;
export const JENDELA_MS = 15 * 60 * 1000;
export const KUNCI_MS = 5 * 60 * 1000;

type Catatan = { gagal: number[]; kunciSampai: number };

export class PembatasPercobaan {
  private catatan = new Map<string, Catatan>();

  constructor(private sekarang: () => number = Date.now) {}

  private ambil(kunci: string): Catatan {
    const c = this.catatan.get(kunci) ?? { gagal: [], kunciSampai: 0 };
    const batas = this.sekarang() - JENDELA_MS;
    c.gagal = c.gagal.filter((t) => t > batas);
    return c;
  }

  /** Waktu (ms epoch) sampai kapan kunci berlaku, atau null kalau tidak terkunci. */
  terkunciSampai(kunci: string): number | null {
    const c = this.catatan.get(kunci);
    return c && c.kunciSampai > this.sekarang() ? c.kunciSampai : null;
  }

  /** Catat satu kegagalan. Hasilnya sisa percobaan, atau waktu kunci kalau batas tercapai. */
  gagal(kunci: string): { sisa: number; kunciSampai: number | null } {
    const c = this.ambil(kunci);
    c.gagal.push(this.sekarang());
    if (c.gagal.length >= MAKS_GAGAL) {
      c.kunciSampai = this.sekarang() + KUNCI_MS;
      c.gagal = [];
      this.catatan.set(kunci, c);
      return { sisa: 0, kunciSampai: c.kunciSampai };
    }
    this.catatan.set(kunci, c);
    return { sisa: MAKS_GAGAL - c.gagal.length, kunciSampai: null };
  }

  berhasil(kunci: string): void {
    this.catatan.delete(kunci);
  }
}

const g = globalThis as unknown as { __pembatasMasuk?: PembatasPercobaan };
/** Satu pembatas untuk seluruh proses (bertahan saat hot reload). */
export const pembatasMasuk = (g.__pembatasMasuk ??= new PembatasPercobaan());
