import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

/*
 * Tombol shadcn dengan gaya Figma BejoStock.
 * - API shadcn: `variant` dan `size`.
 * - API lama (dipakai kode Andrew): `varian` utama|sekunder|ghost|bahaya, `ukuran` s|m|l, `memuat`.
 * Tinggi mengikuti Figma: S 36, M 40, L 48 (di HP minimal 44).
 */
const varianTombol = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-clip-padding whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-b-[3px] border-b-accent-edge bg-accent text-on-accent shadow-tombol hover:bg-accent-hover",
        outline:
          "border-border-strong bg-surface text-fg hover:bg-secondary-hover aria-expanded:bg-secondary-hover",
        secondary:
          "bg-surface-subtle text-fg hover:bg-secondary-hover aria-expanded:bg-secondary-hover",
        ghost: "bg-transparent text-fg hover:bg-secondary-hover aria-expanded:bg-secondary-hover",
        destructive:
          "border-b-[3px] border-b-danger-edge bg-danger text-on-danger shadow-tombol hover:bg-danger-hover",
        link: "text-accent-fg underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 text-style-label-tombol",
        xs: "h-7 gap-1 px-2.5 text-style-caption-strong [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 px-3 text-style-label-tombol-s",
        lg: "h-12 px-6 text-style-label-tombol-l",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type OpsiVarianTombol = Parameters<typeof varianTombol>[0]

/*
 * Kelas tombol untuk elemen lain, misalnya <Link className={buttonVariants({ variant: "outline" })}>.
 * Hasil cva digabung lewat cn supaya kelas yang bentrok terselesaikan. Tanpa ini `border-transparent`
 * bawaan menang atas `border-border-strong`, dan tautan bervarian outline tampil tanpa bingkai.
 */
function buttonVariants(opsi?: OpsiVarianTombol): string {
  return cn(varianTombol(opsi))
}

type Varian = "utama" | "sekunder" | "ghost" | "bahaya"
type Ukuran = "s" | "m" | "l"

const dariVarian: Record<Varian, NonNullable<VariantProps<typeof varianTombol>["variant"]>> = {
  utama: "default",
  sekunder: "outline",
  ghost: "ghost",
  bahaya: "destructive",
}

const dariUkuran: Record<Ukuran, NonNullable<VariantProps<typeof varianTombol>["size"]>> = {
  s: "sm",
  m: "default",
  l: "lg",
}

export type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof varianTombol> & {
    /** Nama lama untuk `variant`. */
    varian?: Varian
    /** Nama lama untuk `size`. */
    ukuran?: Ukuran
    /** Tampilkan putaran dan nonaktifkan tombol. */
    memuat?: boolean
  }

function Button({
  className,
  variant,
  size,
  varian,
  ukuran,
  memuat = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      disabled={disabled || memuat}
      aria-busy={memuat || undefined}
      className={cn(
        buttonVariants({
          variant: variant ?? (varian ? dariVarian[varian] : undefined),
          size: size ?? (ukuran ? dariUkuran[ukuran] : undefined),
        }),
        className
      )}
      {...props}
    >
      {memuat ? (
        <span
          aria-hidden
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      {children}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
