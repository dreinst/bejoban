import Link from "next/link";
import { Badge, Card, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { Dijaga } from "@/features/auth/dijaga";
import { daftarArea } from "@/lib/area";

// Menu "Pengaturan" owner di Figma: pengguna, kategori, batas stok minimum, impor data historis.
// Isi tiap area dikerjakan pemiliknya; halaman ini hanya pintu masuknya.
const BAGIAN = ["/produk", "/kategori", "/peringatan", "/laporan", "/log"];

function Isi() {
  const area = BAGIAN.map((p) => daftarArea.find((a) => a.path === p)).filter((a) => a !== undefined);
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-style-h1 md:text-style-display">Pengaturan</h1>
        <span aria-hidden className="h-[3px] w-12 rounded-full bg-accent" />
        <p className="text-style-body-m text-fg-muted">Hanya untuk owner.</p>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <Badge nada="garis" className="w-fit">
              Belum dikerjakan
            </Badge>
            <CardTitle>Pengguna</CardTitle>
            <CardDescription>UC-12 (pengguna)</CardDescription>
          </CardHeader>
          <p className="text-style-body-s text-fg-muted">
            Buat akun admin cabang, ganti sandi, dan nonaktifkan akun. Sementara ini akun dibuat lewat seed.
          </p>
        </Card>
        {area.map((a) => (
          <Link key={a.path} href={a.path} className="rounded-lg">
            <Card className="h-full transition-colors hover:bg-hover">
              <CardHeader>
                <Badge nada="netral" className="w-fit">
                  {a.pemilik}
                </Badge>
                <CardTitle>{a.judul}</CardTitle>
                <CardDescription>{a.useCase}</CardDescription>
              </CardHeader>
              <p className="text-style-body-s text-fg-muted">{a.ringkas}</p>
            </Card>
          </Link>
        ))}
      </section>
    </main>
  );
}

export default function Halaman() {
  return (
    <Dijaga jalur="/pengaturan">
      <Isi />
    </Dijaga>
  );
}
