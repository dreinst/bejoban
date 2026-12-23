"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, type SubmitEvent, useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { opsiJoi } from "@/lib/api";
import { useBuatProduk, useDaftarKategori, useKodeBerikutnya } from "../hooks";
import { skemaProdukBaru } from "../skema";
import type { InputProdukBaru } from "../tipe";
import { terapkanGalatServer } from "./galat-form";
import { KeadaanGalat, KeadaanMemuat, KepalaHalaman } from "./keadaan";
import { KolomUmumProduk, PilihKategori } from "./kolom-produk";

const KOLOM_FORM = ["kode", "nama", "kategoriId", "merek", "ukuran", "barcode", "hargaAcuan", "batasMinimum"] as const;

const NILAI_AWAL: Partial<InputProdukBaru> = { kode: "", nama: "", merek: "", ukuran: "", barcode: "", batasMinimum: 0 };

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-4 text-style-h4">{judul}</legend>
      {children}
    </fieldset>
  );
}

function idKategoriTerpilih(nilai: number | undefined): number | null {
  if (nilai === undefined || !Number.isInteger(nilai) || nilai <= 0) return null;
  return nilai;
}

/**
 * Next.js menyimpan halaman yang ditinggalkan (cacheComponents), jadi isian lama muncul lagi saat form dibuka
 * kembali. Setelah tersimpan, key baru membuat form dari nol; reset() menyisakan kolom angka yang salah terbaca.
 */
export function FormProdukBaru() {
  const [urutan, setUrutan] = useState(0);
  return <IsiFormProdukBaru key={urutan} saatTersimpan={() => setUrutan((n) => n + 1)} />;
}

function IsiFormProdukBaru({ saatTersimpan }: { saatTersimpan: () => void }) {
  const router = useRouter();
  const kategori = useDaftarKategori(true);
  const buat = useBuatProduk();
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const form = useForm<InputProdukBaru>({
    resolver: joiResolver(skemaProdukBaru, opsiJoi),
    defaultValues: NILAI_AWAL,
  });
  const { register, handleSubmit, setValue, setError, control, formState } = form;

  const kategoriId = idKategoriTerpilih(useWatch({ control, name: "kategoriId" }));
  const saranKode = useKodeBerikutnya(kategoriId);
  const kategoriTerpilih = kategori.data?.find((k) => k.id === kategoriId);

  // Saran kode hanya mengisi kolom yang belum diubah sendiri oleh pengguna.
  const kodeDiubahPengguna = Boolean(formState.dirtyFields.kode);
  useEffect(() => {
    if (!saranKode.data || kodeDiubahPengguna) return;
    setValue("kode", saranKode.data.kode);
  }, [saranKode.data, kodeDiubahPengguna, setValue]);

  const simpanNilai = async (nilai: InputProdukBaru) => {
    setGalatUmum(null);
    try {
      const produk = await buat.mutateAsync(nilai);
      toast.add({ title: "Produk tersimpan", description: `${produk.kode} · ${produk.nama}`, type: "success" });
      saatTersimpan();
      router.push(`/produk/${produk.id}`);
    } catch (galat) {
      setGalatUmum(terapkanGalatServer(galat, KOLOM_FORM, (k, pesan) => setError(k, { message: pesan })));
    }
  };

  // isSubmitting baru berubah setelah render ulang; klik kedua yang sangat cepat masih lolos tanpa penanda ini.
  const sedangMenyimpan = useRef(false);
  const simpan = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sedangMenyimpan.current) return;
    sedangMenyimpan.current = true;
    try {
      await handleSubmit(simpanNilai)(e);
    } finally {
      sedangMenyimpan.current = false;
    }
  };

  if (kategori.isPending) return <KeadaanMemuat teks="Memuat kategori..." />;
  if (kategori.isError) return <KeadaanGalat pesan="Kategori gagal dimuat." ulangi={() => kategori.refetch()} />;

  const galat = formState.errors;
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman judul="Tambah produk" keterangan="Kode disarankan dari produk lain di kategori yang sama." />
      <form onSubmit={simpan} noValidate className="flex flex-col gap-6 rounded-lg border border-border-default bg-surface p-4 md:p-6">
        {galatUmum ? (
          <Alert variant="destructive">
            <AlertDescription>{galatUmum}</AlertDescription>
          </Alert>
        ) : null}
        <Bagian judul="Identitas produk">
          <KolomUmumProduk
            kolomKategori={
              <Controller
                control={control}
                name="kategoriId"
                render={({ field, fieldState }) => (
                  <PilihKategori
                    kategori={kategori.data}
                    nilai={field.value}
                    ganti={field.onChange}
                    saatBlur={field.onBlur}
                    inputRef={field.ref}
                    galat={fieldState.error?.message}
                  />
                )}
              />
            }
            daftar={{
              nama: register("nama"),
              merek: register("merek"),
              ukuran: register("ukuran"),
              barcode: register("barcode"),
            }}
            galat={{
              nama: galat.nama?.message,
              merek: galat.merek?.message,
              ukuran: galat.ukuran?.message,
              barcode: galat.barcode?.message,
            }}
          />
          <Input
            label="Kode produk"
            bantuan={saranKode.isFetching ? "Mencari saran kode..." : "Huruf besar, angka, dan tanda -"}
            galat={galat.kode?.message}
            autoCapitalize="characters"
            {...register("kode")}
          />
        </Bagian>
        <Bagian judul="Harga dan stok">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Harga acuan (Rp)"
              inputMode="numeric"
              galat={galat.hargaAcuan?.message}
              {...register("hargaAcuan", { valueAsNumber: true })}
            />
            {kategoriTerpilih?.tipe === "jasa" ? null : (
              <Input
                label="Batas minimum stok (pcs)"
                inputMode="numeric"
                bantuan="Berlaku untuk setiap cabang. 0 berarti tanpa peringatan."
                galat={galat.batasMinimum?.message}
                {...register("batasMinimum", { valueAsNumber: true })}
              />
            )}
          </div>
        </Bagian>
        <div className="flex flex-col-reverse gap-2 border-t border-border-default pt-4 sm:flex-row sm:justify-end">
          <Link href="/produk" className={buttonVariants({ variant: "outline", className: "h-11" })}>
            Batal
          </Link>
          <Button type="submit" className="h-11" memuat={formState.isSubmitting}>
            {formState.isSubmitting ? "Menyimpan..." : "Simpan produk"}
          </Button>
        </div>
      </form>
    </main>
  );
}
