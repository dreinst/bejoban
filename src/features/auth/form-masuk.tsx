"use client";

import { useActionState, useEffect, useState } from "react";
import { Ikon } from "@/components/ikon";
import { Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { masuk, type HasilMasuk } from "./aksi";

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
    <form action={kirim} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="ke" value={ke} />
      <div className="flex flex-col gap-1">
        <h1 className="text-style-h1">Masuk</h1>
        <p className="text-style-body-m text-fg-muted">Pakai akun yang dibuat owner.</p>
      </div>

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
        className="h-11"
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
        className="h-11"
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
      </Button>
      <p className="text-[12px] leading-4 text-fg-muted">Lupa kata sandi? Hubungi owner untuk mengatur ulang.</p>
    </form>
  );
}
