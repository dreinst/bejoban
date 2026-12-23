import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dijaga } from "@/features/auth/dijaga";
import { namaTampil } from "@/features/auth/peran";
import { wajibSesi } from "@/features/auth/sesi";
import { detailTransaksi } from "@/features/kasir/server/query-transaksi";
import { TombolVoid } from "@/features/kasir/komponen/tombol-void";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { db } from "@/lib/db";
import { formatRupiah } from "@/lib/rupiah";
import { formatWaktuWIB } from "@/lib/waktu";

export const metadata = { title: "Detail nota | BejoStock" };
type Props = { params: Promise<{ id: string }> };

async function Isi({ params }: Props) {
  const [sesi, p] = await Promise.all([wajibSesi(), params]);
  const id = Number(p.id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const nota = await detailTransaksi(db, sesi, id);
  if (!nota) notFound();
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman judul={`Nota ${nota.nomor}`} keterangan={nota.status === "void" ? "Transaksi dibatalkan" : "Transaksi selesai"} aksi={<Link href="/kasir/transaksi" className={buttonVariants({ variant: "outline" })}>Riwayat transaksi</Link>} />
      <dl className="grid gap-4 rounded-lg border border-border-default bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div><dt className="text-style-body-s text-fg-muted">Cabang</dt><dd className="text-style-body-m text-fg">{nota.cabang.nama}</dd></div>
        <div><dt className="text-style-body-s text-fg-muted">Kasir</dt><dd className="text-style-body-m text-fg">{namaTampil(nota.pengguna)}</dd></div>
        <div><dt className="text-style-body-s text-fg-muted">Waktu (WIB)</dt><dd className="text-style-body-m text-fg">{formatWaktuWIB(nota.waktuTransaksi)}</dd></div>
        <div><dt className="text-style-body-s text-fg-muted">Metode pembayaran</dt><dd className="text-style-body-m text-fg">{nota.metodeBayar === "qris" ? "QRIS" : nota.metodeBayar === "debit" ? "Debit" : "Tunai"}</dd></div>
      </dl>
      {nota.nomorManual ? <section aria-labelledby="judul-susulan" className="rounded-lg border border-border-default bg-surface p-4">
        <h2 id="judul-susulan" className="text-style-h3 text-fg">Nota susulan: {nota.nomorManual}</h2>
        <p className="mt-2 text-style-body-m text-fg">Alasan: {nota.alasanSusulan}</p>
        {nota.dicatatPada ? <p className="text-style-body-s text-fg-muted">Dicatat pada {formatWaktuWIB(nota.dicatatPada)} WIB. Waktu penjualan di atas mengikuti nota asli.</p> : null}
      </section> : null}
      <Table tabIndex={0}>
        <TableCaption>Rincian barang dan jasa pada nota {nota.nomor}</TableCaption>
        <TableHeader><TableRow><TableHead>Barang / jasa</TableHead><TableHead>Batch</TableHead><TableHead angka>Jumlah</TableHead><TableHead angka>Harga satuan</TableHead><TableHead angka>Diskon tercatat</TableHead><TableHead angka>Subtotal</TableHead></TableRow></TableHeader>
        <TableBody>{nota.detail.map((r) => <TableRow key={r.id}>
          <TableCell><p className="font-semibold">{r.produk.nama}</p><p className="text-style-body-s text-fg-muted">{r.produk.kode} · {r.produk.kategori.tipe === "jasa" ? "Jasa" : "Barang"}</p></TableCell>
          <TableCell>{r.batchId === null ? "—" : `#${r.batchId}`}</TableCell>
          <TableCell angka>{r.jumlah}{r.produk.kategori.tipe === "barang" ? " pcs" : ""}</TableCell>
          <TableCell angka>{formatRupiah(r.hargaSatuan)}</TableCell><TableCell angka>{formatRupiah(r.diskon)}</TableCell><TableCell angka>{formatRupiah(r.subtotal)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
      <p className="text-style-body-s text-fg-muted">Barang dari batch berbeda ditampilkan pada baris terpisah sesuai harga saat transaksi. Diskon nota dibagi proporsional ke setiap baris; kolom diskon adalah total potongan baris tersebut.</p>
      <dl className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 text-style-body-m text-fg">
        <div className="flex justify-between gap-4"><dt>Subtotal sebelum diskon</dt><dd>{formatRupiah(nota.subtotal)}</dd></div>
        <div className="flex justify-between gap-4"><dt>Diskon nota</dt><dd>{formatRupiah(nota.diskon)}</dd></div>
        <div className="flex justify-between gap-4 text-style-h3"><dt>Total nota</dt><dd>{formatRupiah(nota.total)}</dd></div>
      </dl>
      {nota.alasanVoid ? <p className="text-style-body-m text-fg-danger">Alasan pembatalan: {nota.alasanVoid}</p> : null}
      {nota.status === "selesai" ? <TombolVoid id={nota.id} nomor={nota.nomor} /> : null}
      <Link href="/kasir" className={`${buttonVariants({ variant: "outline" })} self-start`}>Kembali ke kasir</Link>
    </main>
  );
}

export default function Halaman(props: Props) {
  return <Dijaga jalur="/kasir/transaksi/[id]"><Isi {...props} /></Dijaga>;
}
