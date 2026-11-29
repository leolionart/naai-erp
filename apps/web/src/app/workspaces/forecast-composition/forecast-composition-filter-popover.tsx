"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverActiveAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SECTION_LABELS } from "./forecast-composition-queries";

export function SelectField({
  name,
  label,
  values,
  allowAll = false,
}: Readonly<{ name: string; label: string; values: readonly string[]; allowAll?: boolean }>) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select name={name} defaultValue={allowAll ? "__all" : values[0]}>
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

export function ForecastCompositionFilterPopover({
  open,
  searchParams,
  onOpenChange,
  onApply,
  onClear,
}: Readonly<{
  open: boolean;
  searchParams: ReadonlyURLSearchParams;
  onOpenChange: (open: boolean) => void;
  onApply: (form: FormData) => void;
  onClear: () => void;
}>) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverActiveAnchor open={Boolean(open)} />
      <PopoverContent
        align="end"
        sideOffset={8}
        className="max-h-[min(80vh,40rem)] w-[min(92vw,30rem)] overflow-y-auto"
      >
        <form action={onApply} className="flex h-full min-h-0 flex-col">
          <PopoverHeader>
            <PopoverTitle>Bộ lọc forecast components</PopoverTitle>
            <PopoverDescription>Filter được lưu trên URL để chia sẻ đúng view.</PopoverDescription>
          </PopoverHeader>
          <FieldGroup className="min-h-0 flex-1 overflow-y-auto px-4">
            <SelectField
              name="section"
              label="Section"
              values={Object.keys(SECTION_LABELS)}
              allowAll
            />
            <Field>
              <FieldLabel htmlFor="filter-kind">Kind</FieldLabel>
              <Input id="filter-kind" name="kind" defaultValue={searchParams.get("kind") ?? ""} />
            </Field>
            <SelectField
              name="reviewState"
              label="Review state"
              values={["not_required", "pending", "reviewed"]}
              allowAll
            />
          </FieldGroup>
          <PopoverFooter>
            <Button type="submit">Áp dụng</Button>
            <Button type="button" variant="outline" onClick={onClear}>
              Xóa lọc
            </Button>
          </PopoverFooter>
        </form>
      </PopoverContent>
    </Popover>
  );
}
