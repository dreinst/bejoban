import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KeadaanKosong } from "@/features/produk/komponen/keadaan";
import type { Laporan } from "../server/query";

const format = new Intl.NumberFormat("id-ID");
// Agregat rupiah dapat melampaui batas integer aman Number, walaupun setiap nota masih DECIMAL(12,0).
const angka = (v: string) => format.format(BigInt(v));
const uang = (v: string) => `Rp ${angka(v)}`;

function Kartu({ label, nilai, keterangan }: { label: string; nilai: string; keterangan?: string }) {
  return <dl className="flex min-w-0 flex-col gap-2 rounded-lg border border-border-default bg-surface p-4">
    <dt className="text-style-body-s text-fg-muted">{label}</dt><dd className="break-words text-style-h2 text-fg">{nilai}</dd>
    {keterangan ? <dd className="text-style-body-s text-fg-muted">{keterangan}</dd> : null}
  </dl>;
}

type Props = { input: { dari: string; sampai: string; kelompok: string; cabangId?: string }; cabang: { id: number; nama: string }[]; laporan: Laporan | null; galat: string | null };
export function LayarLaporan({ input, cabang, laporan, galat }: Props) {
  const jual = laporan?.penjualan;
  const stok = laporan?.stok;
  function tautan(halaman: number) {
    const p = new URLSearchParams({ dari: laporan!.filter.dari, sampai: laporan!.filter.sampai, kelompok: laporan!.filter.kelompok, halamanStok: String(halaman) });
    if (laporan!.filter.cabangId) p.set("cabangId", String(laporan!.filter.cabangId));
    return `/laporan?${p}#mutasi-stok`;
  }
  return <>
    <section aria-labelledby="judul-filter-laporan" className="rounded-lg border border-border-default bg-surface p-4">
      <h2 id="judul-filter-laporan" className="text-style-h3 text-fg">Filter laporan</h2>
      <form action="/laporan" method="get" aria-labelledby="judul-filter-laporan" className="mt-4 flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Input type="date" name="dari" label="Dari tanggal (WIB)" min="1970-01-01" required defaultValue={input.dari} />
          <Input type="date" name="sampai" label="Sampai tanggal (WIB)" min="1970-01-01" required defaultValue={input.sampai} />
          <div className="flex flex-col gap-1">
            <label htmlFor="cabang-laporan" className="text-style-label-kolom text-fg-label">Cabang</label>
            <NativeSelect id="cabang-laporan" name="cabangId" defaultValue={input.cabangId ?? ""} className="w-full">
              <NativeSelectOption value="">Semua cabang</NativeSelectOption>
              {cabang.map((c) => <NativeSelectOption key={c.id} value={String(c.id)}>{c.nama}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="kelompok-laporan" className="text-style-label-kolom text-fg-label">Rekap penjualan</label>
            <NativeSelect id="kelompok-laporan" name="kelompok" defaultValue={input.kelompok} className="w-full">
              <NativeSelectOption value="harian">Harian</NativeSelectOption><NativeSelectOption value="bulanan">Bulanan</NativeSelectOption>
            </NativeSelect>
          </div>
        </div>
        <p className="text-style-body-s text-fg-muted">Maksimal 366 hari per laporan. Rekap bulanan tetap mengikuti tanggal awal dan akhir yang dipilih.</p>
        <Button type="submit" className="self-start">Tampilkan laporan</Button>
      </form>
    </section>
    {galat ? <p role="alert" className="rounded-lg border border-border-default bg-surface p-4 text-style-body-m text-fg-danger">{galat}</p> : null}
    {jual && stok ? <>
      <section aria-labelledby="judul-penjualan" className="flex flex-col gap-4">
        <h2 id="judul-penjualan" className="text-style-h2 text-fg">Penjualan selesai</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Kartu label="Penjualan bersih" nilai={uang(jual.ringkasan.penjualan)} keterangan="Total nota selesai setelah diskon." />
          <Kartu label="Diskon" nilai={uang(jual.ringkasan.diskon)} keterangan={`Subtotal sebelum diskon ${uang(jual.ringkasan.subtotal)}.`} />
          <Kartu label="Nota selesai" nilai={angka(jual.ringkasan.nota)} keterangan={`${angka(jual.ringkasan.barang)} pcs barang · ${angka(jual.ringkasan.jasa)} jasa.`} />
        </div>
        <p className="text-style-body-s text-fg-muted">Mengikuti waktu penjualan asli, termasuk nota susulan. Nota void dikeluarkan dari periode penjualannya sesuai status saat laporan dibuka.</p>
        {jual.baris.length === 0 ? <KeadaanKosong judul="Belum ada penjualan selesai" keterangan="Pilih tanggal atau cabang lain untuk melihat rekap." /> : <Table wadahProps={{ tabIndex: 0, role: "region", "aria-labelledby": "judul-penjualan", className: "max-h-[60vh] overflow-auto" }}>
          <TableCaption>Periode yang memiliki nota selesai · {laporan!.filter.kelompok === "harian" ? "harian" : "bulanan"} · WIB</TableCaption>
          <TableHeader className="sticky top-0 z-10"><TableRow><TableHead>Periode</TableHead><TableHead>Cabang</TableHead><TableHead angka>Nota</TableHead><TableHead angka>Barang (pcs)</TableHead><TableHead angka>Jasa</TableHead><TableHead angka>Diskon</TableHead><TableHead angka>Penjualan bersih</TableHead></TableRow></TableHeader>
          <TableBody>{jual.baris.map((r) => <TableRow key={`${r.periode}:${r.cabangId}`}>
            <th scope="row" className="sticky left-0 bg-surface px-4 py-3 text-style-body-m font-medium whitespace-nowrap">{r.periode}</th>
            <TableCell>{r.cabang}</TableCell><TableCell angka>{angka(r.nota)}</TableCell><TableCell angka>{angka(r.barang)}</TableCell><TableCell angka>{angka(r.jasa)}</TableCell><TableCell angka>{uang(r.diskon)}</TableCell><TableCell angka>{uang(r.penjualan)}</TableCell>
          </TableRow>)}</TableBody>
          <TableFooter><TableRow><TableCell colSpan={2}>Total rentang terpilih</TableCell><TableCell angka>{angka(jual.ringkasan.nota)}</TableCell><TableCell angka>{angka(jual.ringkasan.barang)}</TableCell><TableCell angka>{angka(jual.ringkasan.jasa)}</TableCell><TableCell angka>{uang(jual.ringkasan.diskon)}</TableCell><TableCell angka>{uang(jual.ringkasan.penjualan)}</TableCell></TableRow></TableFooter>
        </Table>}
      </section>
      <section id="mutasi-stok" aria-labelledby="judul-mutasi" className="flex scroll-mt-6 flex-col gap-4">
        <h2 id="judul-mutasi" className="text-style-h2 text-fg">Barang masuk dan keluar</h2>
        <div className="grid gap-3 md:grid-cols-3"><Kartu label="Mutasi masuk" nilai={`${angka(stok.ringkasan.masuk)} pcs`} /><Kartu label="Mutasi keluar" nilai={`${angka(stok.ringkasan.keluar)} pcs`} /><Kartu label="Perubahan bersih" nilai={`${angka(stok.ringkasan.bersih)} pcs`} keterangan="Perubahan selama periode, bukan saldo akhir stok." /></div>
        <p className="text-style-body-s text-fg-muted">Mengikuti waktu pencatatan buku stok, mencakup penerimaan, penjualan, void, opname dan transfer. Nota susulan dapat tercatat sebagai mutasi pada hari yang berbeda dari waktu penjualannya.</p>
        {stok.baris.length === 0 ? <KeadaanKosong judul="Belum ada pergerakan stok" keterangan="Tidak ada mutasi pada rentang tanggal dan cabang ini." /> : <Table wadahProps={{ tabIndex: 0, role: "region", "aria-labelledby": "judul-mutasi", className: "max-h-[60vh] overflow-auto" }}>
          <TableCaption>Ringkasan mutasi per produk dan cabang · kuantitas dalam pcs</TableCaption>
          <TableHeader className="sticky top-0 z-10"><TableRow><TableHead>Produk</TableHead><TableHead>Cabang</TableHead><TableHead angka>Masuk</TableHead><TableHead angka>Keluar</TableHead><TableHead angka>Bersih</TableHead><TableHead angka>Terjual</TableHead><TableHead angka>Kembali void</TableHead></TableRow></TableHeader>
          <TableBody>{stok.baris.map((r) => <TableRow key={`${r.cabangId}:${r.produkId}`}>
            <th scope="row" className="sticky left-0 max-w-60 bg-surface px-4 py-3 text-style-body-m font-medium"><p>{r.nama}</p><p className="text-style-caption text-fg-muted">{r.kode}</p></th>
            <TableCell>{r.cabang}</TableCell><TableCell angka>{angka(r.masuk)}</TableCell><TableCell angka>{angka(r.keluar)}</TableCell><TableCell angka>{angka(r.bersih)}</TableCell><TableCell angka>{angka(r.jual)}</TableCell><TableCell angka>{angka(r.void)}</TableCell>
          </TableRow>)}</TableBody>
        </Table>}
        {stok.meta.total > stok.meta.per ? <nav aria-label="Halaman ringkasan mutasi stok" className="flex flex-wrap items-center justify-between gap-3">
          {stok.meta.halaman > 1 ? <Link href={tautan(stok.meta.halaman - 1)} className={buttonVariants({ variant: "outline" })}>Sebelumnya</Link> : <span />}
          <p className="text-style-body-s text-fg-muted">Halaman {stok.meta.halaman} dari {Math.ceil(stok.meta.total / stok.meta.per)} · {stok.meta.total} produk/cabang</p>
          {stok.meta.halaman < Math.ceil(stok.meta.total / stok.meta.per) ? <Link href={tautan(stok.meta.halaman + 1)} className={buttonVariants({ variant: "outline" })}>Berikutnya</Link> : <span />}
        </nav> : null}
      </section>
    </> : null}
  </>;
}
