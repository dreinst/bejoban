import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  bantuan?: string;
  galat?: string;
};

export function Input({ label, bantuan, galat, id, className, ...sisa }: InputProps) {
  const idKolom = id ?? (label ? `kolom-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);
  const idPesan = idKolom ? `${idKolom}-pesan` : undefined;

  return (
    <div className="flex flex-col gap-1">
      {label ? (
        <label htmlFor={idKolom} className="text-style-label-kolom text-fg-label">
          {label}
        </label>
      ) : null}
      <input
        id={idKolom}
        aria-invalid={galat ? true : undefined}
        aria-describedby={galat || bantuan ? idPesan : undefined}
        className={cn(
          "h-10 w-full rounded-md border bg-surface px-3 text-style-body-m text-fg placeholder:text-fg-muted",
          "focus:border-border-focus focus:outline-none focus:ring-[3px] focus:ring-focus-ring",
          "read-only:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50",
          galat ? "border-error-solid" : "border-border-input",
          className,
        )}
        {...sisa}
      />
      {galat || bantuan ? (
        <p
          id={idPesan}
          className={cn("text-style-body-s", galat ? "text-fg-danger" : "text-fg-muted")}
        >
          {galat ?? bantuan}
        </p>
      ) : null}
    </div>
  );
}
