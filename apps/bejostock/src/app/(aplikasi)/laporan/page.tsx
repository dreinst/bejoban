import Link from "next/link";
import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { cabangUntukSesi } from "@/features/barang-masuk/server/cabang";
import { bacaLaporan } from "@/features/laporan/server/baca";
import { skemaLaporan } from "@/features/laporan/skema";
import { LayarLaporan } from "@/features/laporan/komponen/layar-laporan";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { buttonVariants } from "@/components/ui/button";
import { opsiJoi } from "@/lib/api";
import { tanggalWIB } from "@/lib/waktu";

export const metadata = { title: "Laporan dan rekap | BejoStock" };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Isi({ searchParams }: Props) {
  const [sesi, param] = await Promise.all([wajibSesi(), searchParams]);
  const hariIni = tanggalWIB(new Date());
  const satu = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;
  const input = { dari: satu(param.dari) ?? `${hariIni.slice(0, 8)}01`, sampai: satu(param.sampai) ?? hariIni,
    kelompok: satu(param.kelompok) ?? "harian", cabangId: satu(param.cabangId) || undefined, halamanStok: satu(param.halamanStok) };
  const { value: filter, error } = skemaLaporan.validate(input, opsiJoi);
  const [laporan, cabang] = await Promise.all([error ? null : bacaLaporan(sesi, filter), cabangUntukSesi(sesi)]);
  return <main className="flex flex-col gap-6 p-4 md:p-8">
    <KepalaHalaman judul="Laporan dan rekap" keterangan="Ringkasan penjualan serta pergerakan stok berdasarkan rentang tanggal WIB." aksi={<Link href="/kasir/transaksi" className={buttonVariants({ variant: "outline" })}>Riwayat dan ekspor CSV</Link>} />
    <LayarLaporan input={input} cabang={cabang} laporan={laporan} galat={error ? error.details.map((d) => d.message).join(" ") : null} />
  </main>;
}

export default function Halaman(props: Props) {
  return <Dijaga jalur="/laporan"><Isi {...props} /></Dijaga>;
}
