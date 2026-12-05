import Link from "next/link";
import { Ikon } from "@/components/ikon";
import { keluar } from "./aksi";
import { berandaPeran, cariHalaman, labelBeranda, namaTampil } from "./peran";
import { wajibSesi } from "./sesi";

/** Isi halaman 403 (Figma 2a dan 2b). Dipakai forbidden.tsx dan halaman /akses-ditolak hasil tolakan proxy. */
export async function AksesDitolak({ jalur }: { jalur?: string }) {
  const sesi = await wajibSesi();
  const halaman = jalur ? cariHalaman(jalur) : undefined;
  const { nama } = namaTampil(sesi.peran, sesi.namaCabang);
  const peranTeks = sesi.peran === "owner" ? "owner" : `admin cabang ${sesi.namaCabang ?? ""}`.trim();
  const hanyaOwner = halaman?.peran.length === 1 && halaman.peran[0] === "owner";

  return (
    <main className="grid min-h-[calc(100dvh-3.5rem)] place-items-start p-4 md:place-items-center md:p-8 lg:min-h-dvh">
      <section className="flex w-full max-w-lg flex-col gap-4 rounded-lg border border-border-default bg-surface p-5 shadow-kartu md:p-9">
        <span className="grid size-11 place-items-center rounded-full bg-error-bg text-error-solid">
          <Ikon nama="galat" className="size-5" />
        </span>
        <div className="flex flex-col gap-2">
          <p className="text-style-caption-strong uppercase text-fg-label">Kode 403</p>
          <h1 className="text-style-h1">Akses ditolak</h1>
          <p className="text-style-body-m text-fg-muted">
            {halaman
              ? `Halaman ${halaman.judul} ${hanyaOwner ? "hanya untuk owner" : "tidak tersedia untuk peranmu"}.`
              : "Halaman ini tidak tersedia untuk peranmu."}{" "}
            Kamu masuk sebagai {nama} ({peranTeks}).
          </p>
        </div>
        <div className="rounded-md bg-surface-subtle p-3">
          <p className="text-style-body-s font-bold text-fg">Yang bisa kamu lakukan</p>
          <p className="text-style-body-s text-fg-muted">
            {/* Teks Figma ditulis untuk halaman Forecasting. Halaman owner lain memakai saran yang lebih umum. */}
            {halaman?.jalur === "/forecasting"
              ? "Minta owner membagikan rekap atau rekomendasi restock."
              : "Minta owner membukakan halaman ini atau membagikan isinya."}{" "}
            Percobaan membuka halaman ini tercatat di log aktivitas.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={berandaPeran(sesi)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border-b-[3px] border-accent-edge bg-accent px-4 text-style-label-tombol text-on-accent shadow-tombol hover:bg-accent-hover"
          >
            <Ikon nama="kembali" />
            Kembali ke {labelBeranda(sesi.peran, sesi.namaCabang)}
          </Link>
          <form action={keluar}>
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-4 text-style-label-tombol text-fg hover:bg-secondary-hover"
            >
              <Ikon nama="keluar" />
              Keluar
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
