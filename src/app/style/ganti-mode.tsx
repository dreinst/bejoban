"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** Tombol uji untuk melihat tema Light dan Dark. Tidak menyimpan pilihan. */
export function GantiMode() {
  const [gelap, setGelap] = useState(false);

  return (
    <Button
      varian="sekunder"
      ukuran="s"
      onClick={() => {
        const berikut = !gelap;
        document.documentElement.classList.toggle("dark", berikut);
        setGelap(berikut);
      }}
    >
      {gelap ? "Mode terang" : "Mode gelap"}
    </Button>
  );
}
