import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Peran } from "@/features/auth/peran";
import { tanggal } from "@/lib/format";
import { formatRupiah } from "@/lib/rupiah";
import type { BatchDto, DetailProdukDto, StatusHargaBatch, StokCabangDto } from "../tipe";
import { KeadaanKosong } from "./keadaan";
import { SelStok } from "./sel-stok";

const LABEL_SUMBER: Record<string, string> = { barang_masuk: "Barang masuk", opname: "Opname", transfer: "Transfer" };

function LencanaHarga({ batch }: { batch: BatchDto }) {
  const varian: Record<StatusHargaBatch, "sukses" | "peringatan" | "destructive"> = {
    berlaku: "sukses",
    menunggu: "peringatan",
    ditolak: "destructive",
  };
  const label: Record<StatusHargaBatch, string> = {
    berlaku: "Berlaku",
    menunggu: `Menunggu ${batch.hargaDiajukan ? formatRupiah(batch.hargaDiajukan) : ""}`.trim(),
    ditolak: "Pengajuan ditolak",
  };
  return <Badge variant={varian[batch.statusHarga]}>{label[batch.statusHarga]}</Badge>;
}

function TabelBatch({ batch, peran }: { batch: BatchDto[]; peran: Peran }) {
  if (batch.length === 0) {
    return <p className="text-style-body-s text-fg-muted">Tidak ada batch dengan sisa stok.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Masuk</TableHead>
          <TableHead angka>Sisa / awal</TableHead>
          <TableHead angka>Harga beli</TableHead>
          <TableHead angka>Harga jual</TableHead>
          {peran === "owner" ? <TableHead angka>Margin</TableHead> : null}
          <TableHead>Sumber</TableHead>
          <TableHead>Status harga</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {batch.map((b) => (
          <TableRow key={b.id}>
            <TableCell>{tanggal(b.tanggalMasuk)}</TableCell>
            <TableCell angka>
              {b.sisa} / {b.jumlahAwal}
            </TableCell>
            <TableCell angka>{formatRupiah(b.hargaBeli)}</TableCell>
            <TableCell angka>{formatRupiah(b.hargaJual)}</TableCell>
            {peran === "owner" ? <TableCell angka>{b.margin ? formatRupiah(b.margin) : "–"}</TableCell> : null}
            <TableCell>{LABEL_SUMBER[b.sumber] ?? b.sumber}</TableCell>
            <TableCell>
              <LencanaHarga batch={b} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function BagianCabang({ stok, batch, peran }: { stok: StokCabangDto; batch: BatchDto[]; peran: Peran }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-style-h3">{stok.cabang}</h3>
        <div className="flex items-start gap-6">
          <SelStok stok={stok} />
          <div className="flex flex-col">
            <span className="text-style-caption text-fg-muted">Batas minimum</span>
            <span className="text-style-angka-tabel">{stok.batasMinimum} pcs</span>
          </div>
        </div>
      </div>
      <TabelBatch batch={batch.filter((b) => b.cabangId === stok.cabangId)} peran={peran} />
    </section>
  );
}

export function TabStokBatch({ produk, peran }: { produk: DetailProdukDto; peran: Peran }) {
  if (produk.stok.length === 0) {
    return <KeadaanKosong judul="Tanpa stok" keterangan="Produk jasa tidak memakai stok dan batch." />;
  }
  return (
    <div className="flex flex-col gap-8">
      {produk.stok.map((s) => (
        <BagianCabang key={s.cabangId} stok={s} batch={produk.batch} peran={peran} />
      ))}
    </div>
  );
}
