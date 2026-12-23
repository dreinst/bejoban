import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";

/** Pesan detail nota untuk ID salah, nota tidak ada, dan nota di luar akses cabang. */
export default function NotaTidakDitemukan() {
  return (
    <main className="flex flex-col items-start gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Nota tidak ditemukan"
        keterangan="Nota tidak tersedia atau tidak dapat diakses. Silakan kembali ke riwayat transaksi."
      />
      <Link href="/kasir/transaksi" className={buttonVariants({ variant: "outline" })}>
        Kembali ke riwayat transaksi
      </Link>
    </main>
  );
}
