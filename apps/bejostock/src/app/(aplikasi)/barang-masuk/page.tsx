import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarBarangMasuk } from "@/features/barang-masuk/komponen/layar-barang-masuk";
import { cabangUntukSesi } from "@/features/barang-masuk/server/cabang";

async function Isi() {
  const sesi = await wajibSesi();
  const cabang = await cabangUntukSesi(sesi);
  return <LayarBarangMasuk peran={sesi.peran} cabang={cabang} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/barang-masuk">
      <Isi />
    </Dijaga>
  );
}
