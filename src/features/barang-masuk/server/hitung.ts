/**
 * Hitungan murni barang masuk (docs/prd/02-barang-masuk.md bagian "Fungsi murni").
 * Tanpa impor server, jadi dipakai juga oleh form di browser untuk pratinjau "= N pcs" dan peringatan lunak.
 */

/** Selisih harga jual terhadap harga acuan yang dianggap mencurigakan (30%). */
const BATAS_SELISIH_ACUAN = 0.3;

export type PeranHarga = "admin" | "owner";

export type HasilBaris = { jumlahPcs: number; hargaBeliPcs: number };

export type KeputusanHargaBatch = { hargaBatch: number; buatPengajuan: boolean; ubahAcuan: boolean };

function bulatPositif(nilai: number): boolean {
  return Number.isInteger(nilai) && nilai > 0;
}

/**
 * Ubah jumlah dan harga beli dari satuan input (lusin, karton) ke pcs.
 * Harga per pcs dibulatkan ke rupiah terdekat (0,5 ke atas), sama dengan `bulatkanRupiah(…, "terdekat")`.
 * Semua masukan bilangan bulat positif, jadi `Math.round` memberi hasil yang sama tanpa runtime Prisma.
 */
export function hitungBaris(input: { jumlah: number; isi: number; hargaBeliSatuan: number }): HasilBaris {
  // Joi sudah menolak nilai ini di jalur normal; penjaga ini mencegah stok pecahan atau harga Infinity bila
  // fungsi dipanggil dari tempat lain tanpa validasi.
  if (!bulatPositif(input.jumlah)) throw new RangeError("Jumlah harus bilangan bulat lebih dari 0");
  if (!bulatPositif(input.isi)) throw new RangeError("Isi satuan harus bilangan bulat lebih dari 0");
  if (!bulatPositif(input.hargaBeliSatuan)) throw new RangeError("Harga beli harus bilangan bulat lebih dari 0");
  return {
    jumlahPcs: input.jumlah * input.isi,
    hargaBeliPcs: Math.round(input.hargaBeliSatuan / input.isi),
  };
}

/**
 * Harga jual batch baru. Harga berbeda dari admin menunggu persetujuan owner, jadi batch memakai harga lama.
 *
 * Produk tanpa harga acuan (null), keputusan tim 6 Des 2026:
 * - batch langsung memakai harga input supaya barang tetap bisa dijual, karena belum ada harga lama;
 * - admin: tetap dibuat pengajuan restock, dan harga acuan baru terisi saat owner menyetujui
 *   (hanya owner yang menentukan harga acuan);
 * - owner: harga input langsung menjadi harga acuan.
 */
export function putuskanHargaBatch(input: {
  hargaJual: number;
  hargaAcuan: number | null;
  peran: PeranHarga;
}): KeputusanHargaBatch {
  if (input.hargaAcuan === null) {
    const olehAdmin = input.peran === "admin";
    return { hargaBatch: input.hargaJual, buatPengajuan: olehAdmin, ubahAcuan: !olehAdmin };
  }
  if (input.hargaJual === input.hargaAcuan) {
    return { hargaBatch: input.hargaJual, buatPengajuan: false, ubahAcuan: false };
  }
  if (input.peran === "admin") {
    return { hargaBatch: input.hargaAcuan, buatPengajuan: true, ubahAcuan: false };
  }
  return { hargaBatch: input.hargaJual, buatPengajuan: false, ubahAcuan: true };
}

/** Peringatan yang ditampilkan di form tetapi tidak menolak simpan. */
export function peringatanLunak(input: {
  hargaJual: number;
  hargaBeliPcs: number;
  hargaAcuan: number | null;
}): string[] {
  const pesan: string[] = [];
  if (input.hargaJual <= input.hargaBeliPcs) {
    pesan.push("Harga jual tidak lebih tinggi dari harga beli per pcs");
  }
  if (input.hargaAcuan === null || input.hargaAcuan <= 0) return pesan;

  const selisih = Math.abs(input.hargaJual - input.hargaAcuan) / input.hargaAcuan;
  if (selisih > BATAS_SELISIH_ACUAN) {
    pesan.push("Harga jual berbeda lebih dari 30% dari harga acuan");
  }
  return pesan;
}
