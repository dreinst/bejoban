import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RingkasanPeringatanDto } from "@/features/peringatan/tipe";
import { KepalaHalaman, KeadaanKosong } from "@/features/produk/komponen/keadaan";
import { tanggal, tanggalPendek } from "@/lib/format";
import { tanggalWIB } from "@/lib/waktu";
import type { Dashboard } from "../server/query";

const formatAngka = new Intl.NumberFormat("id-ID");
const jumlah = (nilai: string | number) => formatAngka.format(BigInt(nilai));
const rupiah = (nilai: string) => `Rp ${jumlah(nilai)}`;
const tanggalKalender = (iso: string) => `${iso}T00:00:00+07:00`;

function StokPerCabang({ peringatan }: { peringatan: RingkasanPeringatanDto["perCabang"] }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-style-h3 text-fg">Stok menipis dan habis</h2>
        <Link href="/peringatan" className={buttonVariants({ variant: "outline", size: "sm" })}>Lihat peringatan</Link>
      </div>
      {peringatan.length > 0 ? (
        <Table className="min-w-0" aria-label="Peringatan stok aktif per cabang">
          <TableHeader>
            <TableRow>
              <TableHead className="px-3">Cabang</TableHead>
              <TableHead angka className="px-3">Menipis</TableHead>
              <TableHead angka className="px-3">Habis</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {peringatan.map((c) => (
              <TableRow key={c.cabangId}>
                <th scope="row" className="whitespace-normal px-3 py-2 text-left font-medium text-fg">{c.nama}</th>
                <TableCell angka className="px-3">{jumlah(c.jumlah - c.habis)}</TableCell>
                <TableCell angka className="px-3">{jumlah(c.habis)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : <p className="text-style-body-s text-fg-muted">Belum ada cabang.</p>}
    </Card>
  );
}

function PengajuanMenunggu({ total }: { total: number }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-style-h3 text-fg">Pengajuan harga</h2>
        <Link href="/harga" className={buttonVariants({ variant: "outline", size: "sm" })}>Lihat pengajuan</Link>
      </div>
      <dl className="rounded-md bg-surface-subtle p-3">
        <dt className="text-style-body-s text-fg-muted">Menunggu keputusan</dt>
        <dd className="mt-1 text-style-h2 tabular-nums text-fg">{jumlah(total)}</dd>
      </dl>
    </Card>
  );
}

function RingkasanCabang({ data }: { data: Dashboard }) {
  if (!data.cabang.length) {
    return <KeadaanKosong judul="Belum ada cabang" keterangan="Ringkasan tampil setelah cabang tersedia." />;
  }

  return (
    <section aria-label="Ringkasan per cabang" className="grid gap-4 lg:grid-cols-2">
      {data.cabang.map((cabang) => (
        <Card key={cabang.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-style-h3 text-fg">{cabang.nama}</h2>
            <Link href={{ pathname: "/laporan", query: { dari: data.awalBulan, sampai: data.hariIni, cabangId: cabang.id } }}
              className={buttonVariants({ variant: "outline", size: "sm" })} aria-label={`Laporan ${cabang.nama}`}>
              Lihat laporan
            </Link>
          </div>
          <dl className="grid gap-x-4 gap-y-3 min-[420px]:grid-cols-2">
            {[
              { label: "Penjualan hari ini", nilai: rupiah(cabang.penjualanHari) },
              { label: "Penjualan bulan ini", nilai: rupiah(cabang.penjualanBulan) },
              { label: "Mutasi masuk bulan ini", nilai: `${jumlah(cabang.masuk)} pcs` },
              { label: "Mutasi keluar bulan ini", nilai: `${jumlah(cabang.keluar)} pcs` },
            ].map(({ label, nilai }) => (
              <div key={label} className="min-w-0 rounded-md bg-surface-subtle p-3">
                <dt className="text-style-body-s text-fg-muted">{label}</dt>
                <dd className="mt-1 break-words text-style-h3 tabular-nums text-fg">{nilai}</dd>
              </div>
            ))}
          </dl>
        </Card>
      ))}
      <p className="text-style-body-s text-fg-muted lg:col-span-2">
        Mutasi mengikuti waktu pencatatan buku stok dan mencakup penerimaan, penjualan, void, opname, dan transfer.
      </p>
    </section>
  );
}

function TrenPenjualan({ tren }: { tren: Dashboard["tren"] }) {
  const puncak = tren.reduce((tertinggi, hari) => {
    const nilai = BigInt(hari.penjualan);
    return nilai > tertinggi ? nilai : tertinggi;
  }, BigInt(0));

  return (
    <Card>
      <h2 className="text-style-h3 text-fg">Tren penjualan 7 hari</h2>
      {puncak === BigInt(0) ? <p className="text-style-body-s text-fg-muted">Total penjualan 7 hari terakhir Rp0.</p> : (
        <ol className="flex flex-col gap-2" aria-label="Penjualan semua cabang per hari">
          {tren.map((hari) => {
            const persen = Number(BigInt(hari.penjualan) * BigInt(1000) / puncak) / 10;
            return (
              <li key={hari.tanggal} className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1 sm:grid-cols-[4.25rem_minmax(0,1fr)_minmax(8rem,auto)]">
                <time dateTime={hari.tanggal} className="text-style-body-s text-fg-muted">{tanggalPendek(tanggalKalender(hari.tanggal))}</time>
                <div className="h-2.5 rounded-full bg-surface-subtle" aria-hidden="true">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${persen}%`, minWidth: hari.penjualan === "0" ? 0 : 2 }} />
                </div>
                <span className="col-start-2 break-words text-right text-style-body-s tabular-nums text-fg sm:col-start-auto">{rupiah(hari.penjualan)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

function RingkasanRestock({ restock, hariIni }: { restock: Dashboard["restock"]; hariIni: string }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-style-h3 text-fg">Rekomendasi restock</h2>
        {restock?.contoh ? <Badge nada="peringatan">Data contoh</Badge> : null}
      </div>
      {restock && restock.saran.length > 0 ? (
        <ul className="divide-y divide-border-default">
          {restock.saran.map((saran) => (
            <li key={saran.id} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="break-words text-style-body-m-strong text-fg">{saran.produk.nama}</p>
                <p className="text-style-body-s text-fg-muted">{saran.produk.kode} · {saran.cabang.nama}</p>
              </div>
              <p className="text-style-body-s tabular-nums text-fg">
                {jumlah(saran.saranJumlah)} pcs · {tanggalWIB(saran.saranTanggal) < hariIni
                  ? <span className="text-fg-danger">Terlambat sejak {tanggalPendek(saran.saranTanggal)}</span>
                  : tanggal(saran.saranTanggal)}
              </p>
            </li>
          ))}
        </ul>
      ) : <p className="text-style-body-s text-fg-muted">{restock ? "Tidak ada rekomendasi aktif pada pembaruan terakhir." : "Belum ada hasil rekomendasi restock."}</p>}
      {restock && restock.jumlahLainnya > 0 ? <p className="text-style-body-s text-fg-muted">dan {jumlah(restock.jumlahLainnya)} rekomendasi lainnya</p> : null}
      {restock ? <p className="text-style-body-s text-fg-muted">Pembaruan {tanggal(restock.dibuat)}</p> : null}
      <Link href="/forecasting" className={buttonVariants({ variant: "outline", size: "sm", className: "self-start" })}>Lihat forecasting</Link>
    </Card>
  );
}

type PropsDashboard = { data: Dashboard; peringatan: RingkasanPeringatanDto["perCabang"]; pengajuanMenunggu: number };

export function LayarDashboard({ data, peringatan, pengajuanMenunggu }: PropsDashboard) {
  return (
    <main className="flex min-w-0 flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman judul="Dashboard owner" keterangan={`${tanggal(tanggalKalender(data.hariIni))} · WIB`} />
      <section aria-label="Peringatan dan pengajuan" className="grid gap-4 lg:grid-cols-2">
        <StokPerCabang peringatan={peringatan} />
        <PengajuanMenunggu total={pengajuanMenunggu} />
      </section>
      <RingkasanCabang data={data} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <TrenPenjualan tren={data.tren} />
        <RingkasanRestock restock={data.restock} hariIni={data.hariIni} />
      </div>
    </main>
  );
}
