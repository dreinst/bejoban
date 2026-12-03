import Link from "next/link";
import { Badge, Card, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { daftarArea } from "@/lib/area";

export default function Beranda() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6 md:p-10">
      <header className="flex flex-col gap-2">
        <p className="text-style-caption-strong uppercase text-fg-muted">Capstone Asah A26-CS233</p>
        <h1 className="text-style-display">BejoStock</h1>
        <p className="text-style-body-l text-fg-muted">
          Kasir dan inventaris multi-cabang untuk Bejo Ban. Ini project base: kerangka, tema, dan
          skema database. Fiturnya dikerjakan per area di bawah.
        </p>
        <p>
          <Link href="/style" className="text-style-body-m-strong text-accent-fg underline">
            Lihat panduan gaya (/style)
          </Link>
        </p>
      </header>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Area fitur">
        {daftarArea.map((area) => (
          <Link key={area.path} href={area.path} className="rounded-lg">
            <Card className="h-full transition-colors hover:bg-hover">
              <CardHeader>
                <Badge nada={area.pemilik === "Andrew" ? "owner" : "netral"} className="w-fit">
                  {area.pemilik}
                </Badge>
                <CardTitle>{area.judul}</CardTitle>
                <CardDescription>{area.useCase}</CardDescription>
              </CardHeader>
              <p className="text-style-body-s text-fg-muted">{area.ringkas}</p>
            </Card>
          </Link>
        ))}
      </section>
    </main>
  );
}
