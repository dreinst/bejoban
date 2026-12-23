import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { cabangUntukSesi } from "@/features/barang-masuk/server/cabang";
import { daftarTransaksi } from "@/features/kasir/server/query-transaksi";
import { skemaDaftarTransaksi } from "@/features/kasir/skema";
import { FormEkspor } from "@/features/kasir/komponen/form-ekspor";
import { KepalaHalaman, KeadaanKosong } from "@/features/produk/komponen/keadaan";
import { db } from "@/lib/db";
import { formatRupiah } from "@/lib/rupiah";
import { formatWaktuWIB, tanggalWIB } from "@/lib/waktu";

export const metadata = { title: "Riwayat transaksi | BejoStock" };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Isi({ searchParams }: Props) {
  const [sesi, params] = await Promise.all([wajibSesi(), searchParams]);
  const satu = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;
  const { value: filter, error } = skemaDaftarTransaksi.validate({
    q: satu(params.q), cabangId: satu(params.cabangId) || undefined, halaman: satu(params.halaman),
  });
  const cabangDitolak = !error && sesi.peran === "admin" && filter.cabangId !== undefined && filter.cabangId !== sesi.cabangId;
  if (error || cabangDitolak) {
    return (
      <main className="flex flex-col items-start gap-6 p-4 md:p-8">
        <KepalaHalaman
          judul="Riwayat transaksi"
          keterangan={cabangDitolak ? "Kamu hanya dapat melihat riwayat cabangmu." : "Filter riwayat tidak valid. Coba cari ulang dari halaman riwayat transaksi."}
        />
        <Link href="/kasir/transaksi" className={buttonVariants({ variant: "outline" })}>Kembali ke riwayat transaksi</Link>
      </main>
    );
  }
  const [hasil, cabang] = await Promise.all([daftarTransaksi(db, sesi, filter), cabangUntukSesi(sesi)]);
  const halamanTerakhir = Math.max(1, Math.ceil(hasil.meta.total / hasil.meta.per));
  function tautan(halaman: number) {
    const p = new URLSearchParams({ halaman: String(halaman) });
    if (filter.q) p.set("q", filter.q);
    if (filter.cabangId) p.set("cabangId", String(filter.cabangId));
    return `/kasir/transaksi?${p}`;
  }
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman judul="Riwayat transaksi" keterangan="Cari nomor nota dan buka kembali rincian transaksi." aksi={<Link href="/kasir" className={buttonVariants({ variant: "outline" })}>Kembali ke kasir</Link>} />
      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1"><Input label="Nomor nota sistem / manual" name="q" maxLength={40} defaultValue={filter.q ?? ""} placeholder="Cari nomor nota sistem atau manual" /></div>
        {sesi.peran === "owner" ? <div className="flex flex-col gap-1">
          <label htmlFor="cabang-riwayat" className="text-style-label-kolom text-fg-label">Cabang</label>
          <select id="cabang-riwayat" name="cabangId" defaultValue={filter.cabangId ?? ""} className="h-10 rounded-lg border border-border-default bg-surface px-3 text-style-body-m">
            <option value="">Semua cabang</option>
            {cabang.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
          </select>
        </div> : null}
        <Button type="submit" variant="outline">Cari</Button>
      </form>
      <FormEkspor cabang={cabang} owner={sesi.peran === "owner"} hariIni={tanggalWIB(new Date())} />
      {hasil.data.length === 0 ? <KeadaanKosong judul="Transaksi tidak ditemukan" keterangan="Periksa nomor nota atau buat transaksi baru dari kasir." /> : <Table tabIndex={0}>
        <TableCaption>Transaksi tersimpan, waktu dalam WIB</TableCaption>
        <TableHeader><TableRow><TableHead>Nomor nota</TableHead><TableHead>Waktu</TableHead><TableHead>Cabang</TableHead><TableHead>Status</TableHead><TableHead angka>Total</TableHead></TableRow></TableHeader>
        <TableBody>{hasil.data.map((n) => <TableRow key={n.id}>
          <TableCell><Link className="text-accent-fg underline underline-offset-4" href={`/kasir/transaksi/${n.id}`}>{n.nomor}</Link>{n.nomorManual ? <p className="text-style-caption text-fg-muted">Susulan: {n.nomorManual}</p> : null}</TableCell>
          <TableCell className="whitespace-nowrap">{formatWaktuWIB(n.waktuTransaksi)}</TableCell>
          <TableCell>{n.cabang.nama}</TableCell><TableCell>{n.status === "void" ? "Dibatalkan" : "Selesai"}</TableCell>
          <TableCell angka>{formatRupiah(n.total)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>}
      {halamanTerakhir > 1 ? <nav aria-label="Halaman riwayat transaksi" className="flex flex-wrap items-center justify-between gap-3">
        {hasil.meta.halaman > 1 ? <Link className={buttonVariants({ variant: "outline" })} href={tautan(hasil.meta.halaman - 1)}>Sebelumnya</Link> : <span />}
        <p className="text-style-body-s text-fg-muted">Halaman {hasil.meta.halaman} dari {halamanTerakhir}</p>
        {hasil.meta.halaman < halamanTerakhir ? <Link className={buttonVariants({ variant: "outline" })} href={tautan(hasil.meta.halaman + 1)}>Berikutnya</Link> : <span />}
      </nav> : null}
    </main>
  );
}

export default function Halaman(props: Props) {
  return <Dijaga jalur="/kasir/transaksi"><Isi {...props} /></Dijaga>;
}
