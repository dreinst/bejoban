import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

/*
 * Badge shadcn dengan gaya Figma BejoStock (radius 5, teks 11 px tebal).
 * - API shadcn: `variant`.
 * - API lama (dipakai kode Andrew): `nada`.
 * Warna status selalu disertai teks. Biru tidak dipakai: info memakai abu netral.
 */
const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm border px-2 py-0.5 text-[11px] leading-4 font-bold whitespace-nowrap transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-focus-ring [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "border-transparent bg-accent text-on-accent",
        secondary: "border-info-line bg-info-bg text-info-fg",
        destructive: "border-error-line bg-error-bg text-error-fg",
        outline: "border-border-strong bg-surface text-fg",
        ghost: "border-transparent hover:bg-hover",
        link: "border-transparent text-accent-fg underline-offset-4 hover:underline",
        sukses: "border-success-line bg-success-bg text-success-fg",
        peringatan: "border-warning-line bg-warning-bg text-warning-fg",
        gelap: "border-transparent bg-inverse text-fg-inverse",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
)

export type NadaBadge = "sukses" | "peringatan" | "bahaya" | "netral" | "gelap" | "garis" | "owner"

const dariNada: Record<NadaBadge, NonNullable<VariantProps<typeof badgeVariants>["variant"]>> = {
  sukses: "sukses",
  peringatan: "peringatan",
  bahaya: "destructive",
  netral: "secondary",
  gelap: "gelap",
  garis: "outline",
  owner: "default",
}

export type BadgeProps = useRender.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /** Nama lama untuk `variant`. */
    nada?: NadaBadge
  }

function Badge({ className, variant, nada, render, ...props }: BadgeProps) {
  const varian = variant ?? (nada ? dariNada[nada] : undefined)
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant: varian }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant: varian,
    },
  })
}

export { Badge, badgeVariants }
