"use client";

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
import { currentPeriodId } from "./performance-comparison-helpers";

function SelectField({
  name,
  label,
  value,
  options,
}: Readonly<{
  name: string;
  label: string;
  value: string;
  options: readonly (readonly [string, string])[];
}>) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select name={name} defaultValue={value}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map(([option, text]) => (
              <SelectItem key={option} value={option}>
                {text}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

export function FilterSheet({
  open,
  onOpenChange,
  query,
  onApply,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: URLSearchParams;
  onApply: (data: FormData) => void;
}>) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverActiveAnchor open={Boolean(open)} />
      <PopoverContent
        align="end"
        sideOffset={8}
        className="max-h-[min(80vh,40rem)] w-[min(92vw,30rem)] overflow-y-auto"
      >
        <form action={onApply} className="flex flex-col">
          <PopoverHeader>
            <PopoverTitle>Bộ lọc hiệu suất</PopoverTitle>
            <PopoverDescription>
              Chọn period, actual basis và dimensions. Các lựa chọn được lưu trên URL.
            </PopoverDescription>
          </PopoverHeader>
          <FieldGroup className="px-4">
            <Field>
              <FieldLabel htmlFor="performance-period">Kỳ so sánh</FieldLabel>
              <Input
                id="performance-period"
                name="periodId"
                defaultValue={query.get("periodId") ?? currentPeriodId()}
                placeholder="CAL-2024-02 hoặc FY2024-P02"
                required
              />
            </Field>
            <SelectField
              name="periodBasis"
              label="Period definition"
              value={query.get("periodBasis") ?? "calendar"}
              options={[
                ["calendar", "Calendar month"],
                ["fiscal", "Fiscal period"],
              ]}
            />
            <SelectField
              name="actualBasis"
              label="Actual basis"
              value={query.get("actualBasis") ?? "recognized"}
              options={[
                ["recognized", "Recognized"],
                ["invoiced", "Invoiced"],
                ["collected", "Collected"],
              ]}
            />
            <Field>
              <FieldLabel htmlFor="performance-cutoff">As-of instant</FieldLabel>
              <Input
                id="performance-cutoff"
                name="asOfInstant"
                defaultValue={query.get("asOfInstant") ?? ""}
                placeholder="2024-02-15T16:59:59Z"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="performance-forecast">Kịch bản dự báo</FieldLabel>
              <Input
                id="performance-forecast"
                name="forecastVersionId"
                defaultValue={query.get("forecastVersionId") ?? ""}
              />
            </Field>
            {[
              ["teamId", "Nhóm"],
              ["serviceLineCode", "Dòng dịch vụ"],
              ["ownerId", "Người phụ trách"],
            ].map(([name, label]) => (
              <Field key={name}>
                <FieldLabel htmlFor={`performance-${name}`}>{label}</FieldLabel>
                <Input
                  id={`performance-${name}`}
                  name={name}
                  defaultValue={query.get(name) ?? ""}
                />
              </Field>
            ))}
          </FieldGroup>
          <PopoverFooter className="sticky bottom-0 bg-popover py-2">
            <Button type="submit">Áp dụng</Button>
          </PopoverFooter>
        </form>
      </PopoverContent>
    </Popover>
  );
}
