import { Dijaga } from "@/features/auth/dijaga";
import { FormKodeReset } from "@/features/auth/form-reset";
import { LayarPengguna } from "@/features/pengguna/komponen/layar-pengguna";
import { daftarCabang } from "@/features/pengguna/server/query";

export const metadata = { title: "Kelola pengguna | BejoStock" };

async function Isi() {
  return (
    <>
      <LayarPengguna cabang={await daftarCabang()} />
      <details className="mt-4 max-w-md rounded-md border border-border-default bg-surface p-4">
        <summary className="cursor-pointer font-semibold">Kode pemulihan kata sandi</summary>
        <div className="mt-3"><FormKodeReset /></div>
      </details>
    </>
  );
}

export default function Halaman() {
  return (
    <Dijaga jalur="/pengguna">
      <Isi />
    </Dijaga>
  );
}
