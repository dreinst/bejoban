import { Dijaga } from "@/features/auth/dijaga";
import { LayarKategori } from "@/features/produk/komponen/layar-kategori";

export default function Halaman() {
  return (
    <Dijaga jalur="/kategori">
      <LayarKategori />
    </Dijaga>
  );
}
