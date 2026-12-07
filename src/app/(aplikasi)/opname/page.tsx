import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarOpname } from "@/features/opname/komponen/layar-opname";

async function Isi() {
  const sesi = await wajibSesi();
  return <LayarOpname peran={sesi.peran} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/opname">
      <Isi />
    </Dijaga>
  );
}
