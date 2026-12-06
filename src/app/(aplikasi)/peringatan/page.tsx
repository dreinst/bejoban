import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarPeringatan } from "@/features/peringatan/komponen/layar-peringatan";

async function Isi() {
  const sesi = await wajibSesi();
  return <LayarPeringatan peran={sesi.peran} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/peringatan">
      <Isi />
    </Dijaga>
  );
}
