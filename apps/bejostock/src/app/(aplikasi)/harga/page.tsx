import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarHarga } from "@/features/harga/komponen/layar-harga";

async function Isi() {
  const sesi = await wajibSesi();
  return <LayarHarga peran={sesi.peran} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/harga">
      <Isi />
    </Dijaga>
  );
}
