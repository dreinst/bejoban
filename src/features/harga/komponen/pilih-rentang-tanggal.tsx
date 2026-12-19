"use client";

import { format, parseISO } from "date-fns";
import { id as lokalTanggal } from "date-fns/locale";
import { CalendarIcon, XIcon } from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { id as lokalKalender } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Format yang diterima server (`YYYY-MM-DD`, dibaca sebagai hari WIB). */
const FORMAT_KIRIM = "yyyy-MM-dd";
const FORMAT_TAMPIL = "d MMM yyyy";

export type RentangTanggal = { dari: string; sampai: string };

type Props = { nilai: RentangTanggal; ubah: (nilai: RentangTanggal) => void; className?: string };

function keRentang(nilai: RentangTanggal): DateRange | undefined {
  if (!nilai.dari) return undefined;
  return { from: parseISO(nilai.dari), to: nilai.sampai ? parseISO(nilai.sampai) : undefined };
}

function keTeks(tanggal: Date | undefined): string {
  if (!tanggal) return "";
  return format(tanggal, FORMAT_KIRIM);
}

function labelRentang(nilai: RentangTanggal): string | null {
  if (!nilai.dari) return null;
  const dari = format(parseISO(nilai.dari), FORMAT_TAMPIL, { locale: lokalTanggal });
  if (!nilai.sampai || nilai.sampai === nilai.dari) return dari;
  return `${dari} – ${format(parseISO(nilai.sampai), FORMAT_TAMPIL, { locale: lokalTanggal })}`;
}

/** Satu tombol untuk rentang tanggal; kosong berarti semua tanggal. */
export function PilihRentangTanggal({ nilai, ubah, className }: Props) {
  const [terbuka, setTerbuka] = useState(false);
  const label = labelRentang(nilai);
  // Satu tanggal saja berarti satu hari itu, bukan "sejak tanggal itu".
  const pilih = (rentang: DateRange | undefined) =>
    ubah({ dari: keTeks(rentang?.from), sampai: keTeks(rentang?.to ?? rentang?.from) });

  return (
    <div className={cn("flex gap-2", className)}>
      <Popover open={terbuka} onOpenChange={setTerbuka}>
        <PopoverTrigger
          aria-label={label ? `Rentang tanggal: ${label}` : "Pilih rentang tanggal"}
          className={cn(
            "flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-border-input bg-surface px-3 text-left text-style-body-m outline-none focus-visible:border-border-focus focus-visible:ring-[3px] focus-visible:ring-focus-ring",
            label ? "text-fg" : "text-fg-muted",
          )}
        >
          <CalendarIcon aria-hidden className="size-4 shrink-0 text-fg-muted" />
          <span className="truncate">{label ?? "Semua tanggal"}</span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="range"
            // Nama hari bawaan 12,8 px; aturan proyek minimal 14 px.
            className="[&_.rdp-weekday]:text-sm"
            locale={lokalKalender}
            selected={keRentang(nilai)}
            onSelect={pilih}
            defaultMonth={keRentang(nilai)?.from}
            disabled={{ after: new Date() }}
          />
        </PopoverContent>
      </Popover>
      {label ? (
        <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Hapus rentang tanggal" onClick={() => ubah({ dari: "", sampai: "" })}>
          <XIcon aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
