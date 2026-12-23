import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { cabangUntukSesi } from "@/features/barang-masuk/server/cabang";
import { LayarKasir } from "@/features/kasir/komponen/layar-kasir";

async function Isi() {
  const sesi = await wajibSesi();
  const cabang = await cabangUntukSesi(sesi);
  return <LayarKasir cabang={cabang} peran={sesi.peran} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/kasir">
      <Isi />
    </Dijaga>
  );
}
