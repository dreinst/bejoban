import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarProduk } from "@/features/produk/komponen/layar-produk";

async function Isi() {
  const sesi = await wajibSesi();
  return <LayarProduk peran={sesi.peran} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/produk">
      <Isi />
    </Dijaga>
  );
}
