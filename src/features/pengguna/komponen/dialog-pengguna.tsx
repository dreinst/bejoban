"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { type RefObject, useRef, useState } from "react";
import { type Control, Controller, useForm, useWatch } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { namaTampil } from "@/features/auth/peran";
import { terapkanGalatServer } from "@/features/produk/komponen/galat-form";
import { opsiJoi } from "@/lib/api";
import { useBuatPengguna, useUbahPengguna } from "../hooks";
import { PANJANG_SANDI_MIN, skemaPenggunaBaru, skemaPenggunaUbah } from "../skema";
import type { CabangPilihan, InputPenggunaBaru, InputPenggunaUbah, PenggunaDto } from "../tipe";
import { PILIHAN_PERAN } from "./label";

const KOLOM_FORM = ["nama", "username", "peran", "cabangId", "sandi"] as const;

type Props = { buka: boolean; tutup: () => void; pengguna: PenggunaDto | null; cabang: CabangPilihan[] };

/** Dialog tambah akun (pengguna null) atau ubah nama, peran, dan cabang. */
export function DialogPengguna({ buka, tutup, pengguna, cabang }: Props) {
  return (
    <Dialog open={buka} onOpenChange={(terbuka) => (terbuka ? undefined : tutup())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{pengguna ? `Ubah ${namaTampil(pengguna)}` : "Tambah akun"}</DialogTitle>
          <DialogDescription>
            {pengguna
              ? "Kalau peran atau cabang diubah, pengguna ini perlu masuk ulang."
              : "Admin hanya mengelola cabangnya. Owner melihat semua cabang."}
          </DialogDescription>
        </DialogHeader>
        {buka ? (
          <FormPengguna key={pengguna?.id ?? "baru"} pengguna={pengguna} cabang={cabang} selesai={tutup} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function nilaiAwal(p: PenggunaDto | null): InputPenggunaBaru {
  if (!p) return { nama: "", username: "", peran: "admin", cabangId: null, sandi: "" };
  return { nama: p.nama ?? "", username: p.username, peran: p.peran, cabangId: p.cabangId, sandi: "" };
}

function FormPengguna(props: { pengguna: PenggunaDto | null; cabang: CabangPilihan[]; selesai: () => void }) {
  const { pengguna, cabang, selesai } = props;
  const buat = useBuatPengguna();
  const ubah = useUbahPengguna();
  const [pesan, setPesan] = useState<string | null>(null);
  // Form ubah memakai skema ubah: username dan sandi tidak dikirim dari sini.
  const { register, handleSubmit, setError, control, formState } = useForm<InputPenggunaBaru>({
    resolver: joiResolver(pengguna ? skemaPenggunaUbah.fork(["nama"], (s) => s.required()) : skemaPenggunaBaru, {
      ...opsiJoi,
      stripUnknown: Boolean(pengguna),
    }),
    defaultValues: nilaiAwal(pengguna),
  });
  // Popup Select dipasang di dalam form: Dialog modal menolak klik di luar dirinya (lihat select.tsx).
  const wadah = useRef<HTMLFormElement>(null);
  const peran = useWatch({ control, name: "peran" });

  const simpan = handleSubmit(async (nilai) => {
    setPesan(null);
    try {
      if (pengguna) {
        // Bandingkan dengan nilai awal, bukan dirtyFields: dirtyFields hanya terisi kalau dibaca saat render.
        const awal = nilaiAwal(pengguna);
        const perubahan: InputPenggunaUbah = {};
        if (nilai.nama !== awal.nama) perubahan.nama = nilai.nama;
        if (nilai.peran !== awal.peran) perubahan.peran = nilai.peran;
        if (nilai.peran !== awal.peran || (nilai.cabangId ?? null) !== awal.cabangId) {
          perubahan.cabangId = nilai.cabangId ?? null;
        }
        if (Object.keys(perubahan).length > 0) await ubah.mutateAsync({ id: pengguna.id, ...perubahan });
      } else {
        await buat.mutateAsync(nilai);
      }
      toast.add({ title: "Akun tersimpan", description: nilai.nama, type: "success" });
      selesai();
    } catch (galat) {
      setPesan(terapkanGalatServer(galat, KOLOM_FORM, (k, isi) => setError(k, { message: isi })));
    }
  });

  return (
    <form ref={wadah} onSubmit={simpan} noValidate className="flex flex-col gap-4">
      {pesan ? (
        <Alert variant="destructive">
          <AlertDescription>{pesan}</AlertDescription>
        </Alert>
      ) : null}
      <Input label="Nama" autoComplete="off" galat={formState.errors.nama?.message} {...register("nama")} />
      {pengguna ? (
        <p className="text-style-body-s text-fg-muted">Username: {pengguna.username} (tidak bisa diubah)</p>
      ) : (
        <Input
          label="Username"
          autoComplete="off"
          autoCapitalize="none"
          bantuan="Dipakai untuk masuk. Huruf kecil, angka, titik, garis bawah, atau tanda minus."
          galat={formState.errors.username?.message}
          {...register("username")}
        />
      )}
      {pengguna?.diriSendiri ? (
        <p className="text-style-body-s text-fg-muted">Peranmu sendiri tidak bisa diubah dari sini.</p>
      ) : (
        <PilihPeran control={control} wadah={wadah} galat={formState.errors.peran?.message} />
      )}
      {peran === "admin" ? (
        <PilihCabang control={control} wadah={wadah} cabang={cabang} galat={formState.errors.cabangId?.message} />
      ) : null}
      {pengguna ? null : (
        <Input
          label="Kata sandi awal"
          type="password"
          autoComplete="new-password"
          bantuan={`Minimal ${PANJANG_SANDI_MIN} karakter. Sampaikan ke pemilik akun lewat jalur pribadi.`}
          galat={formState.errors.sandi?.message}
          {...register("sandi")}
        />
      )}
      <DialogFooter>
        <Button type="button" variant="outline" className="h-11" onClick={selesai}>
          Batal
        </Button>
        <Button type="submit" className="h-11" memuat={formState.isSubmitting}>
          {formState.isSubmitting ? "Menyimpan..." : "Simpan"}
        </Button>
      </DialogFooter>
    </form>
  );
}

type PropsPilih = {
  control: Control<InputPenggunaBaru>;
  wadah: RefObject<HTMLFormElement | null>;
  galat?: string;
};

function PilihPeran({ control, wadah, galat }: PropsPilih) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="kolom-peran" className="text-style-label-kolom text-fg-label">
        Peran
      </label>
      <Controller
        control={control}
        name="peran"
        render={({ field }) => (
          <Select
            items={PILIHAN_PERAN}
            value={field.value}
            onValueChange={(v) => (v === null ? undefined : field.onChange(v))}
            inputRef={field.ref}
          >
            <SelectTrigger id="kolom-peran" onBlur={field.onBlur} className="w-full" aria-invalid={Boolean(galat)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent container={wadah}>
              {PILIHAN_PERAN.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {galat ? <p className="text-style-body-s text-error-fg">{galat}</p> : null}
    </div>
  );
}

function PilihCabang({ control, wadah, cabang, galat }: PropsPilih & { cabang: CabangPilihan[] }) {
  const pilihan = cabang.map((c) => ({ value: c.id, label: c.nama }));
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="kolom-cabang" className="text-style-label-kolom text-fg-label">
        Cabang
      </label>
      <Controller
        control={control}
        name="cabangId"
        render={({ field }) => (
          <Select
            items={pilihan}
            value={field.value}
            onValueChange={(v) => field.onChange(v)}
            inputRef={field.ref}
          >
            <SelectTrigger id="kolom-cabang" onBlur={field.onBlur} className="w-full" aria-invalid={Boolean(galat)}>
              <SelectValue placeholder="Pilih cabang" />
            </SelectTrigger>
            <SelectContent container={wadah}>
              {pilihan.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {galat ? <p className="text-style-body-s text-error-fg">{galat}</p> : null}
    </div>
  );
}
