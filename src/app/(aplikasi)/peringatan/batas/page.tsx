import { Dijaga } from "@/features/auth/dijaga";
import { LayarBatas } from "@/features/peringatan/komponen/layar-batas";

export default function Halaman() {
  return (
    <Dijaga jalur="/peringatan/batas">
      <LayarBatas />
    </Dijaga>
  );
}
