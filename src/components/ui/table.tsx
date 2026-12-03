import type {
  HTMLAttributes,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

// Kepala tabel abu muda, baris dipisah garis tipis, sorot saat hover. Angka rata kanan lewat prop `angka`.
export function Table({ className, ...sisa }: TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border-default bg-surface">
      <table className={cn("w-full min-w-[32rem] border-collapse text-left", className)} {...sisa} />
    </div>
  );
}

export function TableHead({ className, ...sisa }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("bg-surface-subtle", className)} {...sisa} />;
}

export function TableBody({ className, ...sisa }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={className} {...sisa} />;
}

export function TableRow({ className, ...sisa }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn("border-t border-border-default first:border-t-0 hover:bg-hover", className)}
      {...sisa}
    />
  );
}

type SelProps = { angka?: boolean };

export function TableHeaderCell({
  angka,
  className,
  ...sisa
}: ThHTMLAttributes<HTMLTableCellElement> & SelProps) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 text-style-label-kolom text-fg-muted",
        angka && "text-right",
        className,
      )}
      {...sisa}
    />
  );
}

export function TableCell({
  angka,
  className,
  ...sisa
}: TdHTMLAttributes<HTMLTableCellElement> & SelProps) {
  return (
    <td
      className={cn(
        "px-4 py-3 text-style-body-m text-fg",
        angka && "text-right text-style-angka-tabel",
        className,
      )}
      {...sisa}
    />
  );
}
