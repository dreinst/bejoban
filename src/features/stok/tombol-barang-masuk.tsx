import Link from "next/link";
import { Ikon } from "@/components/ikon";
import { cn } from "@/lib/cn";

/** Tombol ke Barang masuk. Dimatikan saat koneksi real-time terputus (Figma 3c). */
export function TombolBarangMasuk({ mati, className }: { mati: boolean; className?: string }) {
  const kelas = cn(
    "inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border-b-[3px] border-accent-edge bg-accent px-4 text-style-label-tombol text-on-accent shadow-tombol",
    mati ? "cursor-not-allowed opacity-50" : "hover:bg-accent-hover",
    className,
  );
  if (mati) {
    return (
      <button type="button" disabled className={kelas} title="Tunggu sampai koneksi real-time tersambung lagi">
        <Ikon nama="tambah" />
        Catat barang masuk
      </button>
    );
  }
  return (
    <Link href="/barang-masuk" className={kelas}>
      <Ikon nama="tambah" />
      Catat barang masuk
    </Link>
  );
}
