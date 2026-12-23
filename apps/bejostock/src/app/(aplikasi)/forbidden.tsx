import { Suspense } from "react";
import { AksesDitolak } from "@/features/auth/akses-ditolak";

// Dirender saat `forbidden()` dipanggil oleh wajibAkses (lapis kedua, sesudah proxy).
export default function Terlarang() {
  return (
    <Suspense>
      <AksesDitolak />
    </Suspense>
  );
}
