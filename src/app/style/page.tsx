import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui";
import { GantiMode } from "./ganti-mode";

export const metadata = { title: "Panduan gaya · BejoStock" };

const warnaInti = [
  ["ink", "bg-ink"],
  ["graphite", "bg-graphite"],
  ["paper", "bg-paper border border-border-default"],
  ["soft", "bg-soft border border-border-default"],
  ["line", "bg-line"],
  ["mute", "bg-mute"],
  ["orange-500 (aksen)", "bg-orange-500"],
  ["orange-600", "bg-orange-600"],
  ["orange-700", "bg-orange-700"],
  ["red-700", "bg-red-700"],
  ["green-600", "bg-green-600"],
  ["yellow-400", "bg-yellow-400"],
];

const warnaSemantic = [
  ["page", "bg-page"],
  ["surface", "bg-surface"],
  ["surface-subtle", "bg-surface-subtle"],
  ["sidebar", "bg-sidebar"],
  ["inverse", "bg-inverse"],
  ["accent", "bg-accent"],
  ["accent-subtle", "bg-accent-subtle"],
  ["success-bg", "bg-success-bg"],
  ["warning-bg", "bg-warning-bg"],
  ["error-bg", "bg-error-bg"],
  ["info-bg", "bg-info-bg"],
];

const huruf = [
  ["text-style-display", "Display Rubik 36"],
  ["text-style-h1", "Heading H1 Rubik 24"],
  ["text-style-h2", "Heading H2 Rubik 18"],
  ["text-style-h3", "Heading H3 Rubik 16"],
  ["text-style-h4", "Heading H4 Rubik 14"],
  ["text-style-body-l", "Body L DM Sans 16"],
  ["text-style-body-m", "Body M DM Sans 14"],
  ["text-style-body-s", "Body S DM Sans 12"],
  ["text-style-label-kolom", "Label kolom DM Sans 12"],
  ["text-style-caption", "Caption DM Sans 11"],
  ["text-style-angka-kpi", "Rp 12.450.000"],
];

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-style-h2">{judul}</h2>
      {children}
    </section>
  );
}

export default function HalamanStyle() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 p-6 md:p-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-style-display">Panduan gaya</h1>
          <p className="text-style-body-m text-fg-muted">
            Token dari Figma &quot;Capstone Project ASAH&quot;, halaman Design Guidelines. Tombol di
            kanan mengganti mode Light dan Dark.
          </p>
        </div>
        <GantiMode />
      </header>

      <Bagian judul="Warna">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {warnaInti.map(([nama, kelas]) => (
            <div key={nama} className="flex flex-col gap-1">
              <div className={`h-12 rounded-md ${kelas}`} />
              <span className="text-style-body-s text-fg-muted">{nama}</span>
            </div>
          ))}
        </div>
        <h3 className="text-style-h4 text-fg-label">Token semantic (ikut mode)</h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {warnaSemantic.map(([nama, kelas]) => (
            <div key={nama} className="flex flex-col gap-1">
              <div className={`h-12 rounded-md border border-border-default ${kelas}`} />
              <span className="text-style-body-s text-fg-muted">{nama}</span>
            </div>
          ))}
        </div>
      </Bagian>

      <Bagian judul="Huruf">
        <Card className="flex flex-col gap-3">
          {huruf.map(([kelas, contoh]) => (
            <div key={kelas} className="flex flex-wrap items-baseline gap-4">
              <code className="w-52 shrink-0 text-style-body-s text-fg-muted">{kelas}</code>
              <span className={kelas}>{contoh}</span>
            </div>
          ))}
        </Card>
      </Bagian>

      <Bagian judul="Tombol">
        <Card className="flex flex-col gap-4">
          {(["utama", "sekunder", "ghost", "bahaya"] as const).map((varian) => (
            <div key={varian} className="flex flex-wrap items-center gap-3">
              <span className="w-20 text-style-body-s text-fg-muted">{varian}</span>
              <Button varian={varian} ukuran="s">Simpan</Button>
              <Button varian={varian} ukuran="m">Simpan</Button>
              <Button varian={varian} ukuran="l">Simpan</Button>
              <Button varian={varian} disabled>Nonaktif</Button>
              <Button varian={varian} memuat>Menyimpan</Button>
            </div>
          ))}
        </Card>
      </Bagian>

      <Bagian judul="Input">
        <Card className="grid gap-4 sm:grid-cols-2">
          <Input label="Nama produk" placeholder="Contoh: Ban Contoh A 185/65 R15" />
          <Input label="Kode" defaultValue="BAN-001" bantuan="Kode unik per produk." />
          <Input label="Harga jual" defaultValue="abc" galat="Isi angka rupiah tanpa titik." />
          <Input label="Hanya baca" defaultValue="Toko Utama" readOnly />
        </Card>
      </Bagian>

      <Bagian judul="Badge">
        <Card className="flex flex-wrap gap-2">
          <Badge nada="sukses">Stok aman</Badge>
          <Badge nada="peringatan">Stok menipis</Badge>
          <Badge nada="bahaya">Stok habis</Badge>
          <Badge nada="peringatan">Menunggu</Badge>
          <Badge nada="sukses">Disetujui</Badge>
          <Badge nada="bahaya">Ditolak</Badge>
          <Badge nada="netral">Selesai</Badge>
          <Badge nada="garis">Void</Badge>
          <Badge nada="gelap">Final</Badge>
          <Badge nada="owner">Owner</Badge>
          <Badge nada="netral">Admin Batu</Badge>
        </Card>
      </Bagian>

      <Bagian judul="Kartu dan tabel">
        <div className="grid gap-5 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>Penjualan hari ini</CardDescription>
              <CardTitle className="text-style-angka-kpi">Rp 4.280.000</CardTitle>
            </CardHeader>
            <Badge nada="sukses">Data contoh</Badge>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Kartu dasar</CardTitle>
              <CardDescription>Padding 20 px, radius 10 px, tanpa sudut terpotong.</CardDescription>
            </CardHeader>
            <p className="text-style-body-m">Isi kartu memakai Body M DM Sans.</p>
          </Card>
        </div>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Barang</TableHeaderCell>
              <TableHeaderCell>Cabang</TableHeaderCell>
              <TableHeaderCell angka>Stok</TableHeaderCell>
              <TableHeaderCell angka>Batas</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Ban Contoh A 185/65 R15</TableCell>
              <TableCell>Toko Utama</TableCell>
              <TableCell angka>7</TableCell>
              <TableCell angka>8</TableCell>
              <TableCell><Badge nada="peringatan">Stok menipis</Badge></TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Ban Contoh B 195/65 R15</TableCell>
              <TableCell>Karanglo</TableCell>
              <TableCell angka>12</TableCell>
              <TableCell angka>4</TableCell>
              <TableCell><Badge nada="sukses">Stok aman</Badge></TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Ban Contoh C 205/55 R16</TableCell>
              <TableCell>Toko Utama</TableCell>
              <TableCell angka>0</TableCell>
              <TableCell angka>4</TableCell>
              <TableCell><Badge nada="bahaya">Stok habis</Badge></TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Bagian>
    </main>
  );
}
