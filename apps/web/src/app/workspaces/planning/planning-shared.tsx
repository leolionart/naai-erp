"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function SelectField({
  name,
  label,
  values,
  allowAll = false,
}: Readonly<{ name: string; label: string; values: readonly string[]; allowAll?: boolean }>) {
  const searchParams = useSearchParams();
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select name={name} defaultValue={searchParams.get(name) ?? (allowAll ? "__all" : values[0])}>
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {allowAll ? <SelectItem value="__all">Tất cả</SelectItem> : null}
            {values.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

export function Fact({ label, value }: Readonly<{ label: string; value: ReactNode }>) {
  return (
    <div className="min-w-0 rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 break-words font-medium capitalize">{value}</div>
    </div>
  );
}
