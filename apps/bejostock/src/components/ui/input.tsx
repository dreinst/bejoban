import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/utils"

/*
 * Kolom isian shadcn dengan gaya Figma BejoStock (tinggi 40, radius 8).
 * Tanpa `label`/`bantuan`/`galat` hasilnya <input> biasa seperti shadcn, sehingga bisa dipakai
 * di dalam Field, InputGroup, dan form shadcn. Dengan salah satunya (API lama, dipakai kode Andrew),
 * input dibungkus label dan pesan yang terhubung lewat aria-describedby.
 */
export type InputProps = React.ComponentProps<"input"> & {
  label?: string
  bantuan?: string
  galat?: string
}

const kelasInput =
  "h-10 w-full min-w-0 rounded-md border border-border-input bg-surface px-3 text-style-body-m text-fg transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-fg placeholder:text-fg-muted focus-visible:border-border-focus focus-visible:ring-[3px] focus-visible:ring-focus-ring read-only:bg-surface-subtle disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-error-solid aria-invalid:ring-[3px] aria-invalid:ring-destructive/20"

function Input({
  className,
  type,
  label,
  bantuan,
  galat,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedby,
  ...props
}: InputProps) {
  const idOtomatis = React.useId()
  const pakaiBungkus = Boolean(label || bantuan || galat)

  if (!pakaiBungkus) {
    return (
      <InputPrimitive
        type={type}
        id={id}
        data-slot="input"
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedby}
        className={cn(kelasInput, className)}
        {...props}
      />
    )
  }

  const idKolom = id ?? `kolom-${idOtomatis}`
  const idPesan = `${idKolom}-pesan`
  return (
    <div className="flex flex-col gap-1">
      {label ? (
        <label htmlFor={idKolom} className="text-style-label-kolom text-fg-label">
          {label}
        </label>
      ) : null}
      <InputPrimitive
        type={type}
        id={idKolom}
        data-slot="input"
        aria-invalid={galat ? true : ariaInvalid}
        aria-describedby={galat || bantuan ? idPesan : ariaDescribedby}
        className={cn(kelasInput, className)}
        {...props}
      />
      {galat || bantuan ? (
        <p id={idPesan} className={cn("text-style-body-s", galat ? "text-fg-danger" : "text-fg-muted")}>
          {galat ?? bantuan}
        </p>
      ) : null}
    </div>
  )
}

export { Input }
