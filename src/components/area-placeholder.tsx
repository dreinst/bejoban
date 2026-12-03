import Link from "next/link";
import { Badge, Card, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { daftarArea } from "@/lib/area";

/** Halaman sementara untuk area fitur yang belum dikerjakan. Ganti isinya saat fitur dibuat. */
export function AreaPlaceholder({ path }: { path: string }) {
  const area = daftarArea.find((a) => a.path === path);
  if (!area) throw new Error(`Area ${path} belum terdaftar di src/lib/area.ts`);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-6">
      <Link href="/" className="text-style-body-s text-fg-muted hover:text-fg">
        &larr; Beranda
      </Link>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge nada="garis">Belum dikerjakan</Badge>
            <Badge nada="netral">{area.pemilik}</Badge>
          </div>
          <CardTitle className="text-style-h1">{area.judul}</CardTitle>
          <CardDescription>{area.useCase}</CardDescription>
        </CardHeader>
        <p className="text-style-body-m text-fg">{area.ringkas}</p>
        <p className="mt-4 text-style-body-s text-fg-muted">
          Kode fitur ini ditaruh di <code>src/features/{area.folder}</code>. Halaman ini hanya
          placeholder, ganti saat fiturnya dikerjakan.
        </p>
      </Card>
    </main>
  );
}
