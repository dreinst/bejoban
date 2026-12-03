import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

// Kartu: padding 20 px, radius 10 px, garis tipis dan bayangan rapat. Bukan kartu potong sudut.
export function Card({ className, ...sisa }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border-default bg-surface p-5 shadow-kartu",
        className,
      )}
      {...sisa}
    />
  );
}

export function CardHeader({ className, ...sisa }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-4 flex flex-col gap-1", className)} {...sisa} />;
}

export function CardTitle({ className, ...sisa }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-style-h3 text-fg", className)} {...sisa} />;
}

export function CardDescription({ className, ...sisa }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-style-body-s text-fg-muted", className)} {...sisa} />;
}
