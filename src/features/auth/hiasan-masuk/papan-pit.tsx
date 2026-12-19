import { cn } from "@/lib/utils";

type IsiPapanPit = { nilai: string; label: string };

const ISI_PAPAN_PIT: IsiPapanPit[] = [
  { nilai: "2", label: "cabang" },
  { nilai: "Live", label: "stok real-time" },
  { nilai: "FIFO", label: "harga per batch" },
];

/** Tiga angka singkat seperti papan informasi di pit. */
export function PapanPit({ className }: { className?: string }): React.ReactElement {
  return (
    <dl className={cn("grid grid-cols-3 divide-x divide-white/10 rounded-lg border border-white/10 bg-white/[0.03]", className)}>
      {ISI_PAPAN_PIT.map((isi) => (
        // Label di dt lebih dulu demi pembaca layar; tampilannya dibalik supaya angka di atas.
        <div key={isi.label} className="flex flex-col-reverse gap-0.5 px-4 py-3">
          <dt className="text-[12px] leading-4 text-gray-400">{isi.label}</dt>
          <dd className="font-display text-[22px] font-extrabold leading-7 text-paper">{isi.nilai}</dd>
        </div>
      ))}
    </dl>
  );
}
