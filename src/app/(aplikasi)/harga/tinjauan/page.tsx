import { Dijaga } from "@/features/auth/dijaga";
import { LayarTinjauan } from "@/features/harga/komponen/layar-tinjauan";

export default function Halaman() {
  return (
    <Dijaga jalur="/harga/tinjauan">
      <LayarTinjauan />
    </Dijaga>
  );
}
