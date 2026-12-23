"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/*
 * Tabel shadcn dengan gaya Figma BejoStock: kepala abu muda, baris dipisah garis tipis, sorot saat
 * hover. Angka rata kanan dan tabular lewat prop `angka` di TableHead dan TableCell.
 * Penamaan mengikuti shadcn: TableHeader = <thead>, TableHead = <th>.
 */

type SelProps = { angka?: boolean }

function Table({ className, wadahProps, ...props }: React.ComponentProps<"table"> & { wadahProps?: React.ComponentProps<"div"> }) {
  return (
    <div
      {...wadahProps}
      data-slot="table-container"
      className={cn("relative w-full overflow-x-auto rounded-lg border border-border-default bg-surface", wadahProps?.className)}
    >
      <table
        data-slot="table"
        className={cn("w-full min-w-[32rem] caption-bottom border-collapse text-left", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("bg-surface-subtle", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={className} {...props} />
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("border-t border-border-default bg-surface-subtle font-bold", className)}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-t border-border-default transition-colors first:border-t-0 hover:bg-hover has-aria-expanded:bg-hover data-[state=selected]:bg-selected",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, angka, ...props }: React.ComponentProps<"th"> & SelProps) {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn(
        "px-4 py-3 text-left align-middle whitespace-nowrap text-style-label-kolom text-fg-muted [&:has([role=checkbox])]:pr-0",
        angka && "text-right",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, angka, ...props }: React.ComponentProps<"td"> & SelProps) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-4 py-3 align-middle text-style-body-m text-fg [&:has([role=checkbox])]:pr-0",
        angka && "text-right text-style-angka-tabel",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-style-body-s text-fg-muted", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
