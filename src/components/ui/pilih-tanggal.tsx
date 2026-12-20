"use client";

import { format, isSameYear, parseISO } from "date-fns";
import { id as lokalTanggal } from "date-fns/locale";
import { CalendarIcon, XIcon } from "lucide-react";
import { useState, type Ref } from "react";
import type { DateRange } from "react-day-picker";
import { id as lokalKalender } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Format yang diterima server (`YYYY-MM-DD`, dibaca sebagai hari WIB). */
export const FORMAT_TANGGAL_KIRIM = "yyyy-MM-dd";
const FORMAT_TAMPIL = "d MMM yyyy";
// Nama hari bawaan 12,8 px; aturan proyek minimal 14 px.
const KELAS_KALENDER = "[&_.rdp-weekday]:text-sm";
const KELAS_PEMICU =
  "flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-border-input bg-surface px-3 text-left text-style-body-m outline-none hover:bg-hover focus-visible:border-border-focus focus-visible:ring-[3px] focus-visible:ring-focus-ring aria-invalid:border-error-solid disabled:cursor-not-allowed disabled:opacity-50";

export type RentangTanggal = { dari: string; sampai: string };

function keTeks(tanggal: Date | undefined): string {
  if (!tanggal) return "";
  return format(tanggal, FORMAT_TANGGAL_KIRIM);
}

function tampil(teks: string): string {
  return format(parseISO(teks), FORMAT_TAMPIL, { locale: lokalTanggal });
}

function keTanggal(teks: string): Date | undefined {
  if (!teks) return undefined;
  return parseISO(teks);
}

function TombolHapus({ label, hapus }: { label: string; hapus: () => void }) {
  return (
    <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={label} onClick={hapus}>
      <XIcon aria-hidden />
    </Button>
  );
}

function IsiPemicu({ label, kosong }: { label: string | null; kosong: string }) {
  return (
    <>
      <CalendarIcon aria-hidden className="size-4 shrink-0 text-fg-muted" />
      <span className={cn("truncate", label ? "text-fg" : "text-fg-muted")}>{label ?? kosong}</span>
    </>
  );
}

type PropsTanggal = {
  /** `YYYY-MM-DD`, atau "" bila belum dipilih. */
  nilai: string;
  ubah: (nilai: string) => void;
  kosong: string;
  id?: string;
  /** Tanpa ini tombol hapus tidak tampil (tanggal wajib). */
  bisaDikosongkan?: boolean;
  /** Tanggal setelah hari ini tidak bisa dipilih. */
  sampaiHariIni?: boolean;
  disabled?: boolean;
  galat?: boolean;
  onBlur?: () => void;
  ref?: Ref<HTMLButtonElement>;
  className?: string;
};

/** Date picker shadcn (Popover + Calendar) untuk satu tanggal. */
export function PilihTanggal({ ref, ...props }: PropsTanggal): React.JSX.Element {
  const [terbuka, setTerbuka] = useState(false);
  const { nilai, ubah, kosong, bisaDikosongkan, sampaiHariIni } = props;
  const label = nilai ? tampil(nilai) : null;
  const pilih = (tanggal: Date | undefined) => {
    ubah(keTeks(tanggal));
    setTerbuka(false);
  };
  return (
    <div className={cn("flex gap-2", props.className)}>
      <Popover open={terbuka} onOpenChange={setTerbuka}>
        <PopoverTrigger
          id={props.id}
          ref={ref}
          disabled={props.disabled}
          onBlur={props.onBlur}
          aria-invalid={props.galat ? true : undefined}
          className={KELAS_PEMICU}
        >
          <IsiPemicu label={label} kosong={kosong} />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            className={KELAS_KALENDER}
            locale={lokalKalender}
            selected={keTanggal(nilai)}
            onSelect={pilih}
            defaultMonth={keTanggal(nilai)}
            disabled={sampaiHariIni ? { after: new Date() } : undefined}
          />
        </PopoverContent>
      </Popover>
      {label && bisaDikosongkan ? <TombolHapus label="Kosongkan tanggal" hapus={() => ubah("")} /> : null}
    </div>
  );
}

function keRentang(nilai: RentangTanggal): DateRange | undefined {
  if (!nilai.dari) return undefined;
  return { from: parseISO(nilai.dari), to: keTanggal(nilai.sampai) };
}

/** Tahun awal tidak diulang bila sama dengan tahun akhir ("30 Nov s.d. 5 Des 2026"), supaya label muat di tombol. */
function tampilAwalRentang(nilai: RentangTanggal): string {
  const awal = parseISO(nilai.dari);
  if (!isSameYear(awal, parseISO(nilai.sampai))) return tampil(nilai.dari);
  return format(awal, "d MMM", { locale: lokalTanggal });
}

function labelRentang(nilai: RentangTanggal): string | null {
  if (!nilai.dari) return null;
  if (!nilai.sampai || nilai.sampai === nilai.dari) return tampil(nilai.dari);
  return `${tampilAwalRentang(nilai)} s.d. ${tampil(nilai.sampai)}`;
}

type PropsRentang = { nilai: RentangTanggal; ubah: (nilai: RentangTanggal) => void; className?: string };

/** Satu tombol untuk rentang tanggal; kosong berarti semua tanggal. */
export function PilihRentangTanggal({ nilai, ubah, className }: PropsRentang): React.JSX.Element {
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
          className={KELAS_PEMICU}
        >
          <IsiPemicu label={label} kosong="Semua tanggal" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="range"
            className={KELAS_KALENDER}
            locale={lokalKalender}
            selected={keRentang(nilai)}
            onSelect={pilih}
            defaultMonth={keRentang(nilai)?.from}
            disabled={{ after: new Date() }}
          />
        </PopoverContent>
      </Popover>
      {label ? <TombolHapus label="Hapus rentang tanggal" hapus={() => ubah({ dari: "", sampai: "" })} /> : null}
    </div>
  );
}
