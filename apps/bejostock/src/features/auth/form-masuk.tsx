"use client";

import { Wrench } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, type CSSProperties } from "react";
import { Ikon } from "@/components/ikon";
import { Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { masuk, type HasilMasuk } from "./aksi";

// Ikon di dalam isian lewat background-image, supaya struktur <Input> (label, galat, aria) tidak berubah.
// Warna garisnya kata kunci CSS "darkgray", sama dengan token gray-400 (#a9a9a9).
const IKON_PENGGUNA =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='darkgray' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='4'/%3E%3Cpath d='M4 21a8 8 0 0 1 16 0'/%3E%3C/svg%3E\")";
const IKON_GEMBOK =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='darkgray' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='4' y='11' width='16' height='10' rx='2'/%3E%3Cpath d='M8 11V7a4 4 0 0 1 8 0v4'/%3E%3C/svg%3E\")";
const KELAS_ISIAN_BERIKON = "h-11 bg-[length:18px_18px] bg-[position:12px_center] bg-no-repeat pl-10";

/** Lencana servis bengkel: kunci pas di lingkaran abu, cincin putus-putus abu muda seperti stempel. */
function EmblemServis() {
  return (
    <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full border-2 border-surface-subtle">
      <span className="grid size-12 place-items-center rounded-full bg-surface-subtle text-fg-label">
        <Wrench className="size-6" strokeWidth={2.25} />
      </span>
    </span>
  );
}

/*
 * Belahan tiket: kepala dan bagian bawah kartu masing-masing dipotong seperempat lingkaran di sudut yang bertemu,
 * jadi di tepi kartu terbentuk lubang setengah lingkaran yang tembus. Tiap gradasi hanya menutup separuh lebar
 * supaya tidak perlu mask-composite. Garis tepi kartu dibuat dengan drop-shadow di bingkai (page.tsx), sehingga
 * ikut melengkung mengikuti lubang, bukan memotong lurus.
 */
const LUBANG_TIKET = "transparent 14px, black 14.5px";
const SEPARUH = "51% 100% no-repeat";

const GAYA_POTONG_BAWAH: CSSProperties = {
  mask: `radial-gradient(circle at 0 100%, ${LUBANG_TIKET}) left / ${SEPARUH}, radial-gradient(circle at 100% 100%, ${LUBANG_TIKET}) right / ${SEPARUH}`,
};

const GAYA_POTONG_ATAS: CSSProperties = {
  mask: `radial-gradient(circle at 0 0, ${LUBANG_TIKET}) left / ${SEPARUH}, radial-gradient(circle at 100% 0, ${LUBANG_TIKET}) right / ${SEPARUH}`,
};

function KepalaKartu() {
  return (
    <div
      className="flex items-center justify-between gap-4 rounded-t-xl bg-surface px-5 pb-5 pt-6 lg:px-8 lg:pt-8"
      style={GAYA_POTONG_BAWAH}
    >
      <div className="flex flex-col gap-1">
        <p className="text-[12px] font-bold uppercase leading-4 text-accent-fg">Selamat datang</p>
        <h1 className="text-style-h1">Masuk</h1>
        <p className="text-style-body-m text-fg-muted">Pakai akun yang dibuat owner.</p>
      </div>
      <EmblemServis />
    </div>
  );
}

function sisaWaktu(ms: number): string {
  const detik = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(detik / 60)).padStart(2, "0")}:${String(detik % 60).padStart(2, "0")}`;
}

function Kotak({ nada, ikon, judul, children }: { nada: "bahaya" | "peringatan" | "info"; ikon: "galat" | "peringatan" | "info"; judul: string; children: React.ReactNode }) {
  return (
    <div
      role={nada === "info" ? "status" : "alert"}
      className={cn(
        "flex gap-2.5 rounded-md border p-3",
        nada === "bahaya" && "border-error-line bg-error-bg text-error-fg",
        nada === "peringatan" && "border-warning-solid bg-warning-bg text-warning-fg",
        nada === "info" && "border-border-default bg-surface-subtle text-fg",
      )}
    >
      <Ikon nama={ikon} className="mt-0.5 size-4 shrink-0" />
      <div className="flex flex-col gap-0.5">
        <p className="text-style-body-s font-bold">{judul}</p>
        <div className="text-[12px] leading-4">{children}</div>
      </div>
    </div>
  );
}

export function FormMasuk({ ke, sesiBerakhir }: { ke: string; sesiBerakhir: boolean }) {
  const [hasil, kirim, sedang] = useActionState<HasilMasuk, FormData>(masuk, null);
  const [lihatSandi, setLihatSandi] = useState(false);
  const [sekarang, setSekarang] = useState(() => Date.now());

  const kunciSampai = hasil?.jenis === "terkunci" ? hasil.sampai : null;
  const terkunci = kunciSampai !== null && kunciSampai > sekarang;

  useEffect(() => {
    if (!kunciSampai) return;
    // Segarkan jam begitu hasil terkunci datang, jangan menunggu detik berikutnya.
    const awal = setTimeout(() => setSekarang(Date.now()), 0);
    const t = setInterval(() => setSekarang(Date.now()), 1000);
    return () => {
      clearTimeout(awal);
      clearInterval(t);
    };
  }, [kunciSampai]);

  const mati = sedang || terkunci;
  const salah = hasil?.jenis === "salah";

  return (
    <form action={kirim} className="flex flex-col" noValidate>
      <input type="hidden" name="ke" value={ke} />
      <KepalaKartu />
      <div className="relative overflow-hidden rounded-b-xl bg-surface" style={GAYA_POTONG_ATAS}>
        <span aria-hidden className="absolute inset-x-6 top-0 border-t-2 border-dashed border-border-default lg:inset-x-8" />
        <div className="flex flex-col gap-4 p-5 lg:px-8 lg:pb-7 lg:pt-6">

          {terkunci ? (
            <Kotak nada="peringatan" ikon="peringatan" judul="Terlalu banyak percobaan masuk">
              Demi keamanan akun, coba lagi dalam {sisaWaktu(kunciSampai - sekarang)}.
            </Kotak>
          ) : salah ? (
            <Kotak nada="bahaya" ikon="galat" judul="Username atau kata sandi salah">
              Sisa {hasil.sisa} percobaan sebelum masuk dikunci 5 menit.
            </Kotak>
          ) : hasil?.jenis === "nonaktif" ? (
            <Kotak nada="bahaya" ikon="galat" judul="Akun ini sudah dinonaktifkan owner">
              Hubungi owner untuk mengaktifkan lagi. Data transaksi lama tetap tersimpan.
            </Kotak>
          ) : hasil?.jenis === "isian" ? (
            <Kotak nada="bahaya" ikon="galat" judul={hasil.pesan}>
              Periksa isian lalu coba lagi.
            </Kotak>
          ) : sesiBerakhir && !hasil ? (
            <Kotak nada="info" ikon="info" judul="Sesi berakhir, silakan masuk lagi">
              Kamu tidak aktif selama 8 jam. Transaksi yang sudah disimpan tetap aman.
            </Kotak>
          ) : null}

          <Input
            label="Username"
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Contoh: admin.batu"
            defaultValue={hasil?.username ?? ""}
            key={`u-${hasil?.username ?? ""}`}
            readOnly={mati}
            className={KELAS_ISIAN_BERIKON}
            style={{ backgroundImage: IKON_PENGGUNA }}
            required
          />
          <Input
            label="Kata sandi"
            id="sandi"
            name="sandi"
            type={lihatSandi ? "text" : "password"}
            autoComplete="current-password"
            readOnly={mati}
            galat={salah ? "Periksa lagi kata sandi. Huruf besar dan kecil dibedakan." : undefined}
            className={KELAS_ISIAN_BERIKON}
            style={{ backgroundImage: IKON_GEMBOK }}
            required
          />
          <label className={cn("flex w-fit items-center gap-2 text-style-body-m", mati && "opacity-50")}>
            <input
              type="checkbox"
              checked={lihatSandi}
              onChange={(e) => setLihatSandi(e.target.checked)}
              disabled={mati}
              className="size-4 accent-[var(--color-accent)]"
            />
            Tampilkan kata sandi
          </label>

          <Button type="submit" ukuran="l" memuat={sedang} disabled={terkunci} className="w-full">
            {sedang ? "Memeriksa akun" : terkunci ? `Coba lagi dalam ${sisaWaktu(kunciSampai - sekarang)}` : "Masuk"}
            {sedang || terkunci ? null : <Ikon nama="panah-kanan" className="size-5" />}
          </Button>
        </div>
        <p className="flex items-center gap-2 border-t border-border-default bg-surface-subtle px-5 py-3 text-[12px] leading-4 text-fg-muted lg:px-8">
          <Ikon nama="info" className="size-4 shrink-0" />
          <Link href="/masuk/reset-password" className="underline">Lupa kata sandi?</Link>
        </p>
      </div>
    </form>
  );
}
