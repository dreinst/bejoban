import { AreaPlaceholder } from "@/components/area-placeholder";
import { Dijaga } from "@/features/auth/dijaga";

export default function Halaman() {
  return (
    <Dijaga jalur="/kasir">
      <AreaPlaceholder path="/kasir" />
    </Dijaga>
  );
}
