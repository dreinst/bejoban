import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { namaTampil } from "@/features/auth/peran";
import { KeadaanKosong } from "@/features/produk/komponen/keadaan";
import { judulLog } from "../format";
import type { DaftarLog, PilihanLog } from "../server/query";

const formatWaktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Jakarta" });
type Props = { input: { dari: string; sampai: string; penggunaId: string; aksi: string }; pilihan: PilihanLog; daftar: DaftarLog | null; galat: string | null };

export function LayarLog({ input, pilihan, daftar, galat }: Props) {
  function tautan(halaman: number) {
    const p = new URLSearchParams({ dari: input.dari, sampai: input.sampai, halaman: String(halaman) });
    if (input.penggunaId) p.set("penggunaId", input.penggunaId);
    if (input.aksi) p.set("aksi", input.aksi);
    return `/log?${p}#catatan-aktivitas`;
  }
  return <>
    <section aria-labelledby="judul-filter-log" className="rounded-lg border border-border-default bg-surface p-4">
      <h2 id="judul-filter-log" className="text-style-h3 text-fg">Filter aktivitas</h2>
      <form action="/log" method="get" aria-labelledby="judul-filter-log" className="mt-4 flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Input type="date" name="dari" label="Dari tanggal (WIB)" min="1970-01-01" required defaultValue={input.dari} />
          <Input type="date" name="sampai" label="Sampai tanggal (WIB)" min="1970-01-01" required defaultValue={input.sampai} />
          <div className="flex flex-col gap-1">
            <label htmlFor="pengguna-log" className="text-style-label-kolom text-fg-label">Pengguna</label>
            <NativeSelect id="pengguna-log" name="penggunaId" defaultValue={input.penggunaId} className="w-full">
              <NativeSelectOption value="">Semua pengguna</NativeSelectOption>
              {input.penggunaId && !pilihan.pengguna.some((p) => String(p.id) === input.penggunaId) ? <NativeSelectOption value={input.penggunaId}>Pengguna #{input.penggunaId}</NativeSelectOption> : null}
              {pilihan.pengguna.map((p) => <NativeSelectOption key={p.id} value={String(p.id)}>{p.nama ? `${p.nama} (${p.username})` : p.username}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="aksi-log" className="text-style-label-kolom text-fg-label">Aktivitas</label>
            <NativeSelect id="aksi-log" name="aksi" defaultValue={input.aksi} className="w-full">
              <NativeSelectOption value="">Semua aktivitas</NativeSelectOption>
              {input.aksi && !pilihan.aksi.includes(input.aksi) ? <NativeSelectOption value={input.aksi}>{judulLog(input.aksi)}</NativeSelectOption> : null}
              {pilihan.aksi.map((a) => <NativeSelectOption key={a} value={a}>{judulLog(a)}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="text-style-body-s text-fg-muted">Maksimal 366 hari per pencarian. Waktu mengikuti saat aktivitas dicatat, termasuk untuk nota susulan.</p>
        <Button type="submit" className="self-start">Tampilkan aktivitas</Button>
      </form>
    </section>
    {galat ? <p role="alert" className="rounded-lg border border-border-default bg-surface p-4 text-style-body-m text-fg-danger">{galat}</p> : null}
    {daftar ? <section id="catatan-aktivitas" aria-labelledby="judul-catatan-log" className="flex scroll-mt-6 flex-col gap-4">
      <h2 id="judul-catatan-log" className="text-style-h2 text-fg">Catatan aktivitas</h2>
      <p className="text-style-body-s text-fg-muted">{new Intl.NumberFormat("id-ID").format(daftar.meta.total)} catatan sesuai filter · terbaru lebih dahulu. Nama dan peran pengguna mengikuti data akun saat ini.</p>
      {daftar.baris.length === 0 ? <KeadaanKosong judul="Belum ada aktivitas sesuai filter" keterangan="Pilih tanggal, pengguna atau jenis aktivitas lain." /> : <Table wadahProps={{ tabIndex: 0, role: "region", "aria-labelledby": "judul-catatan-log", className: "max-h-[65vh] overflow-auto" }}>
        <TableCaption>Aktivitas yang sudah dicatat sistem · waktu WIB</TableCaption>
        <TableHeader className="sticky top-0 z-10"><TableRow><TableHead>Waktu (WIB)</TableHead><TableHead>Pengguna</TableHead><TableHead>Aktivitas</TableHead><TableHead>Data terkait</TableHead><TableHead>Rincian</TableHead></TableRow></TableHeader>
        <TableBody>{daftar.baris.map((r) => <TableRow key={r.id}>
          <th scope="row" className="sticky left-0 bg-surface px-4 py-3 align-top text-style-body-m font-medium whitespace-nowrap"><time dateTime={r.waktu}>{formatWaktu.format(new Date(r.waktu))}</time><p className="text-style-caption text-fg-muted">#{r.id}</p></th>
          <TableCell className="align-top"><p>{namaTampil(r.pengguna)}</p><p className="text-style-caption text-fg-muted">{r.pengguna.peran === "owner" ? "Owner" : "Admin"} · {r.pengguna.username}</p></TableCell>
          <TableCell className="align-top">{judulLog(r.aksi)}</TableCell><TableCell className="align-top">{judulLog(r.entitas)}</TableCell>
          <TableCell>{r.rincian.length ? <details className="min-w-40 max-w-sm">
            <summary className="cursor-pointer rounded text-style-label-tombol text-fg underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Lihat rincian aktivitas ${r.id}`}>Lihat rincian</summary>
            <dl className="mt-3 flex flex-col gap-2">{r.rincian.map((d) => <div key={d.label}><dt className="text-style-body-s font-medium">{d.label}</dt><dd className="whitespace-pre-wrap break-words text-style-body-s text-fg-muted">{d.nilai}</dd></div>)}</dl>
          </details> : <span className="text-style-body-s text-fg-muted">Tanpa rincian</span>}</TableCell>
        </TableRow>)}</TableBody>
      </Table>}
      {daftar.meta.total > daftar.meta.per ? <nav aria-label="Halaman log aktivitas" className="flex flex-wrap items-center justify-between gap-3">
        {daftar.meta.halaman > 1 ? <Link href={tautan(daftar.meta.halaman - 1)} className={buttonVariants({ variant: "outline" })}>Sebelumnya</Link> : <span />}
        <p className="text-style-body-s text-fg-muted">Halaman {daftar.meta.halaman} dari {Math.ceil(daftar.meta.total / daftar.meta.per)}</p>
        {daftar.meta.halaman < Math.ceil(daftar.meta.total / daftar.meta.per) ? <Link href={tautan(daftar.meta.halaman + 1)} className={buttonVariants({ variant: "outline" })}>Berikutnya</Link> : <span />}
      </nav> : null}
    </section> : null}
  </>;
}
