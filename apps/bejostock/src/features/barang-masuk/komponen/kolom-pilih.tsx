"use client";

import type { ReactNode, Ref } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type OpsiPilih<T> = { value: T; label: string };

type Props<T> = {
  id: string;
  label: string;
  opsi: OpsiPilih<T>[];
  nilai: T | undefined;
  ganti: (nilai: T) => void;
  placeholder: string;
  galat?: string;
  bantuan?: ReactNode;
  disabled?: boolean;
  onBlur?: () => void;
  inputRef?: Ref<HTMLInputElement>;
};

/** Select shadcn berlabel untuk form (dipakai lewat Controller), dengan pesan galat seperti `Input`. */
export function KolomPilih<T>(props: Props<T>): React.JSX.Element {
  const idPesan = `${props.id}-pesan`;
  const pesan = props.galat ?? props.bantuan;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={props.id} className="text-style-label-kolom text-fg-label">
        {props.label}
      </label>
      <Select
        items={props.opsi}
        value={props.nilai ?? null}
        onValueChange={(v) => (v === null ? undefined : props.ganti(v))}
        disabled={props.disabled}
        inputRef={props.inputRef}
      >
        <SelectTrigger
          id={props.id}
          size="lg"
          className="w-full"
          onBlur={props.onBlur}
          aria-invalid={props.galat ? true : undefined}
          aria-describedby={pesan ? idPesan : undefined}
        >
          <SelectValue placeholder={props.placeholder} />
        </SelectTrigger>
        <SelectContent>
          {props.opsi.map((o) => (
            <SelectItem key={String(o.value)} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {pesan ? (
        <p id={idPesan} className={props.galat ? "text-style-body-s text-fg-danger" : "text-style-body-s text-fg-muted"}>
          {pesan}
        </p>
      ) : null}
    </div>
  );
}
