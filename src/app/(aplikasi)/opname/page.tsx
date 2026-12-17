import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { cabangUntukSesi } from "@/features/barang-masuk/server/cabang";
import { LayarOpname } from "@/features/opname/komponen/layar-opname";

async function Isi() {
  const sesi = await wajibSesi();
  const cabang = await cabangUntukSesi(sesi);
  return <LayarOpname peran={sesi.peran} cabang={cabang} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/opname">
      <Isi />
    </Dijaga>
  );
}
