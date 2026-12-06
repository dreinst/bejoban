/**
 * Fungsi murni untuk satuan dan kode produk. Tanpa database, aman dipakai di server dan klien.
 * Stok selalu disimpan dalam pcs; lusin dan karton hanya untuk input dan tampilan.
 */

export const NAMA_SATUAN_DASAR = "pcs";

const PANJANG_NOMOR_KODE = 4;
const PANJANG_PREFIX_CADANGAN = 3;
const PREFIX_BAWAAN = "PRD";
const POLA_KODE = /^(.+)-(\d+)$/;

export type SatuanTampil = { nama: string; isi: number };

function pastikanBulatPositif(nilai: number, nama: string): void {
  if (Number.isInteger(nilai) && nilai >= 1) return;
  throw new RangeError(`${nama} harus bilangan bulat minimal 1, diterima ${nilai}`);
}

/**
 * Jumlah dalam satuan besar menjadi pcs: 2 karton isi 12 → 24.
 * Jumlah dan isi wajib bilangan bulat ≥ 1; selain itu RangeError, supaya angka stok pecahan atau nol
 * tidak pernah lolos diam-diam ke batch.
 */
export function keSatuanDasar(jumlah: number, isi: number): number {
  pastikanBulatPositif(jumlah, "Jumlah");
  pastikanBulatPositif(isi, "Isi");
  return jumlah * isi;
}

/**
 * Pecah jumlah pcs ke satuan yang lebih besar, dari yang terbesar: 27 dengan karton isi 12 → "2 karton + 3 pcs".
 * Satuan yang hasilnya 0 tidak ditampilkan. Stok 0 → "0 pcs".
 */
export function pecahStok(jumlahPcs: number, satuan: SatuanTampil[]): string {
  if (jumlahPcs <= 0) return `${jumlahPcs} ${NAMA_SATUAN_DASAR}`;

  const satuanBesar = satuan.filter((s) => s.isi > 1).sort((a, b) => b.isi - a.isi);
  const bagian: string[] = [];
  let sisa = jumlahPcs;
  for (const s of satuanBesar) {
    const banyak = Math.floor(sisa / s.isi);
    if (banyak === 0) continue;
    bagian.push(`${banyak} ${s.nama}`);
    sisa -= banyak * s.isi;
  }
  if (sisa > 0) bagian.push(`${sisa} ${NAMA_SATUAN_DASAR}`);
  return bagian.join(" + ");
}

type KelompokKode = { prefix: string; banyak: number; nomorTerbesar: number; lebar: number };

function kelompokkanKode(kodeLain: string[]): Map<string, KelompokKode> {
  const kelompok = new Map<string, KelompokKode>();
  for (const kode of kodeLain) {
    const cocok = POLA_KODE.exec(kode);
    if (!cocok) continue;
    const [, prefix, angka] = cocok;
    const lama = kelompok.get(prefix) ?? { prefix, banyak: 0, nomorTerbesar: 0, lebar: PANJANG_NOMOR_KODE };
    kelompok.set(prefix, {
      prefix,
      banyak: lama.banyak + 1,
      nomorTerbesar: Math.max(lama.nomorTerbesar, Number(angka)),
      lebar: Math.max(lama.lebar, angka.length),
    });
  }
  return kelompok;
}

/**
 * Saran kode produk berikutnya dari kode lain di kategori yang sama: ["BAN-0001", "BAN-0295"] → "BAN-0296".
 * Kalau kategori memakai beberapa prefix, prefix yang paling sering dipakai yang diikuti.
 * Tanpa kode yang cocok pola PREFIX-ANGKA → `${cadangan}-0001`.
 */
export function saranKodeBerikutnya(kodeLain: string[], cadangan: string): string {
  let terpilih: KelompokKode | undefined;
  for (const k of kelompokkanKode(kodeLain).values()) {
    if (!terpilih || k.banyak > terpilih.banyak) terpilih = k;
  }
  if (!terpilih) return `${cadangan}-${"1".padStart(PANJANG_NOMOR_KODE, "0")}`;

  const nomor = String(terpilih.nomorTerbesar + 1).padStart(terpilih.lebar, "0");
  return `${terpilih.prefix}-${nomor}`;
}

/** Prefix cadangan dari nama kategori: "Oli dan cairan" → "OLI". */
export function prefixDariNamaKategori(nama: string): string {
  const huruf = nama.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const prefix = huruf.slice(0, PANJANG_PREFIX_CADANGAN);
  if (prefix.length === 0) return PREFIX_BAWAAN;
  return prefix;
}
