import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatWaktuWIB } from "@/lib/waktu";
import type { BarangMasukRingkasDto } from "../tipe";

function JenisPemasok({ jenis }: { jenis: BarangMasukRingkasDto["jenisPemasok"] }) {
  return <Badge variant="outline">{jenis === "distributor" ? "Distributor" : "Rekanan"}</Badge>;
}

/** Tabel untuk layar lebar. */
export function TabelBarangMasuk({ data }: { data: BarangMasukRingkasDto[] }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nomor</TableHead>
            <TableHead>Diterima</TableHead>
            <TableHead>Cabang</TableHead>
            <TableHead>Pemasok</TableHead>
            <TableHead angka>Baris</TableHead>
            <TableHead angka>Total pcs</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((d) => (
            <TableRow key={d.id}>
              <TableCell>
                <Link href={`/barang-masuk/${d.id}`} className="text-style-body-m-strong hover:underline">
                  {d.nomor}
                </Link>
                <span className="block text-style-caption text-fg-muted">oleh {d.pencatat}</span>
              </TableCell>
              <TableCell>{formatWaktuWIB(d.tanggalTerima)}</TableCell>
              <TableCell>{d.cabang?.nama ?? "–"}</TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-2">
                  {d.pemasok} <JenisPemasok jenis={d.jenisPemasok} />
                </span>
              </TableCell>
              <TableCell angka>{d.jumlahBaris}</TableCell>
              <TableCell angka>{d.totalPcs}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Kartu untuk ponsel. */
export function KartuBarangMasuk({ data }: { data: BarangMasukRingkasDto[] }) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {data.map((d) => (
        <li key={d.id}>
          <Link
            href={`/barang-masuk/${d.id}`}
            className="flex min-h-11 flex-col gap-2 rounded-lg border border-border-default bg-surface p-4 hover:bg-hover"
          >
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-style-body-m-strong">{d.nomor}</span>
              <span className="text-style-caption text-fg-muted">{d.cabang?.nama ?? "–"}</span>
            </span>
            <span className="flex flex-wrap items-center gap-2 text-style-body-s">
              {d.pemasok} <JenisPemasok jenis={d.jenisPemasok} />
            </span>
            <span className="text-style-caption text-fg-muted">
              {formatWaktuWIB(d.tanggalTerima)} · {d.jumlahBaris} baris · {d.totalPcs} pcs
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
