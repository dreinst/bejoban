import { Dijaga } from "@/features/auth/dijaga";
import { LayarPengguna } from "@/features/pengguna/komponen/layar-pengguna";
import { daftarCabang } from "@/features/pengguna/server/query";

export const metadata = { title: "Kelola pengguna | BejoStock" };

async function Isi() {
  return <LayarPengguna cabang={await daftarCabang()} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/pengguna">
      <Isi />
    </Dijaga>
  );
}
