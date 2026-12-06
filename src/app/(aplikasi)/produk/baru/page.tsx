import { Dijaga } from "@/features/auth/dijaga";
import { FormProdukBaru } from "@/features/produk/komponen/form-produk-baru";

export default function Halaman() {
  return (
    <Dijaga jalur="/produk/baru">
      <FormProdukBaru />
    </Dijaga>
  );
}
