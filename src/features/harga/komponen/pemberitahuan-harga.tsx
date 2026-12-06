"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { formatRupiah } from "@/lib/rupiah";
import { useEventRealtime } from "@/lib/realtime-klien";
import { kunci } from "../hooks";

/**
 * Dipasang sekali di kerangka aplikasi. Owner mendapat toast pengajuan baru dan tinjauan baru; admin mendapat toast
 * saat pengajuan cabangnya diputuskan (event itu dikirim ke pengaju, cabangnya, dan owner sesuai PRD 00 bagian 9).
 *
 * Lencana jumlah pengajuan di menu owner dihitung server component layout, jadi disegarkan dengan router.refresh().
 * Event pengajuan jarang, jadi memuat ulang server component tidak terasa berat.
 */
export function PemberitahuanHarga({ penyetuju }: { penyetuju: boolean }): null {
  const router = useRouter();
  const queryClient = useQueryClient();
  const segarkanRingkasan = () => queryClient.invalidateQueries({ queryKey: kunci.ringkasan });

  useEventRealtime("pengajuan:baru", (data) => {
    if (!penyetuju) return;
    toast.add({
      title: "Pengajuan harga baru",
      description: `${data.produkNama}: ${formatRupiah(data.hargaLama)} → ${formatRupiah(data.hargaBaru)} oleh ${data.pengaju}`,
      type: "info",
    });
    segarkanRingkasan();
    router.refresh();
  });

  useEventRealtime("pengajuan:diputuskan", (data) => {
    segarkanRingkasan();
    if (penyetuju) {
      router.refresh();
      return;
    }
    const sudahDisetujui = data.status === "disetujui";
    toast.add({
      title: sudahDisetujui ? "Pengajuan harga disetujui" : "Pengajuan harga ditolak",
      description: sudahDisetujui
        ? `Harga ${formatRupiah(data.hargaBaru)} sudah berlaku.`
        : "Harga lama tetap dipakai.",
      type: sudahDisetujui ? "success" : "warning",
    });
  });

  useEventRealtime("tinjauan:baru", (data) => {
    if (!penyetuju) return;
    toast.add({ title: "Perlu ditinjau", description: data.ringkasan, type: "info" });
    queryClient.invalidateQueries({ queryKey: kunci.ringkasanTinjauan });
  });

  return null;
}
