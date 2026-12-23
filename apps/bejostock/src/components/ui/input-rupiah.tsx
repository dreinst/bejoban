"use client"

import * as React from "react"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { apakahRupiahMinus, bacaAngkaRupiah, pisahRibuan } from "@/lib/rupiah"
import { cn } from "@/lib/utils"

/*
 * Isian rupiah bulat: pengguna mengetik "100000" dan kolom langsung menampilkan "100.000" dengan awalan "Rp".
 * Nilai yang dikirim ke luar tetap angka (atau undefined bila kosong), jadi cocok dengan Joi dan Controller
 * react-hook-form: `<Controller render={({ field }) => <InputRupiah nilai={field.value} ubah={field.onChange} ... />} />`.
 */
const PESAN_MINUS = "Harga tidak boleh minus. Tanda minus tidak dipakai."

export type InputRupiahProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode"
> & {
  nilai: number | undefined
  ubah: (nilai: number | undefined) => void
  label?: string
  bantuan?: string
  galat?: string
  /** Kelas untuk bingkai kolom (misalnya tinggi `h-11`). */
  kelasBingkai?: string
}

function jumlahDigit(teks: string): number {
  return teks.replace(/\D/g, "").length
}

/** Posisi kursor tepat setelah digit ke-n, supaya kursor tidak loncat ke akhir saat titik ribuan bertambah. */
function posisiSetelahDigit(teks: string, n: number): number {
  if (n === 0) return 0
  let hitung = 0
  for (let i = 0; i < teks.length; i++) {
    if (/\d/.test(teks[i])) hitung++
    if (hitung === n) return i + 1
  }
  return teks.length
}

function useKursorRupiah(teks: string) {
  const elemenRef = React.useRef<HTMLInputElement | null>(null)
  const digitKiriRef = React.useRef<number | null>(null)

  const terapkanKursor = React.useCallback(() => {
    const el = elemenRef.current
    if (!el || digitKiriRef.current === null || document.activeElement !== el) return
    const posisi = posisiSetelahDigit(teks, digitKiriRef.current)
    el.setSelectionRange(posisi, posisi)
    digitKiriRef.current = null
  }, [teks])

  React.useLayoutEffect(terapkanKursor, [terapkanKursor])

  // React mengembalikan isi kolom ke nilai terkontrol setelah onChange; kursor dipasang sesudahnya.
  const pulihkanKursor = () => requestAnimationFrame(terapkanKursor)

  // Dipanggil dari onChange: elemen dicatat di sini supaya ref dari luar (Controller) bisa diteruskan apa adanya.
  const catatKursor = (el: HTMLInputElement) => {
    elemenRef.current = el
    digitKiriRef.current = jumlahDigit(el.value.slice(0, el.selectionStart ?? el.value.length))
  }

  // Backspace tepat setelah titik (atau Delete tepat sebelum titik) melompati titiknya, supaya digit di sebelahnya
  // yang terhapus; tanpa ini titik muncul lagi dan kursor terasa tersangkut.
  const lompatiTitik = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget
    const posisi = el.selectionStart
    if (posisi === null || posisi !== el.selectionEnd) return
    if (e.key === "Backspace" && el.value[posisi - 1] === ".") el.setSelectionRange(posisi - 1, posisi - 1)
    if (e.key === "Delete" && el.value[posisi] === ".") el.setSelectionRange(posisi + 1, posisi + 1)
  }

  return { catatKursor, pulihkanKursor, lompatiTitik }
}

function InputRupiah({
  nilai,
  ubah,
  label,
  bantuan,
  galat: galatLuar,
  kelasBingkai,
  className,
  id,
  ref,
  onKeyDown,
  onBlur,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedby,
  ...props
}: InputRupiahProps) {
  const teks = pisahRibuan(nilai)
  const { catatKursor, pulihkanKursor, lompatiTitik } = useKursorRupiah(teks)
  const idOtomatis = React.useId()
  const idKolom = id ?? `rupiah-${idOtomatis}`
  const idPesan = `${idKolom}-pesan`
  // Minus ditolak dengan pesan; kalau tandanya dibuang diam-diam, "-5000" terbaca 5.000. Pesan bertahan sampai
  // kolom ditinggalkan, supaya tidak hilang begitu digit berikutnya diketik.
  const [adaMinus, setAdaMinus] = React.useState(false)
  const galat = adaMinus ? PESAN_MINUS : galatLuar
  const adaPesan = Boolean(galat || bantuan)

  const kolom = (
    <InputGroup className={kelasBingkai}>
      <InputGroupAddon>Rp</InputGroupAddon>
      <InputGroupInput
        {...props}
        ref={ref}
        id={idKolom}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={teks}
        onChange={(e) => {
          catatKursor(e.currentTarget)
          const minus = apakahRupiahMinus(e.currentTarget.value)
          if (minus) setAdaMinus(true)
          const baru = minus ? nilai : bacaAngkaRupiah(e.currentTarget.value)
          // Ketikan bukan digit tidak mengubah nilai, jadi tidak ada render ulang: kembalikan kursor di sini.
          if (baru === nilai) pulihkanKursor()
          else ubah(baru)
        }}
        onKeyDown={(e) => {
          lompatiTitik(e)
          onKeyDown?.(e)
        }}
        onBlur={(e) => {
          setAdaMinus(false)
          onBlur?.(e)
        }}
        aria-invalid={galat ? true : ariaInvalid}
        aria-describedby={adaPesan ? idPesan : ariaDescribedby}
        className={cn("tabular-nums", className)}
      />
    </InputGroup>
  )

  if (!label && !adaPesan) return kolom
  return (
    <div className="flex flex-col gap-1">
      {label ? (
        <label htmlFor={idKolom} className="text-style-label-kolom text-fg-label">
          {label}
        </label>
      ) : null}
      {kolom}
      {adaPesan ? (
        <p id={idPesan} className={cn("text-style-body-s", galat ? "text-fg-danger" : "text-fg-muted")}>
          {galat ?? bantuan}
        </p>
      ) : null}
    </div>
  )
}

export { InputRupiah }
