"use client";

import { type ComponentProps, useEffect, useId, useState } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FormRecordRow } from "./accounting-reference-options";
import { optionName, partyName, relationId } from "./party-project-dimensions";

export function RelationshipFields({
  projects,
  projectId,
  onProjectChange,
  projectRequired,
}: {
  projects: readonly FormRecordRow[];
  projectId: string;
  onProjectChange(value: string): void;
  projectRequired?: boolean;
}) {
  return (
    <>
      <Field>
        <FieldLabel>Dự án nhận doanh thu / chi phí</FieldLabel>
        <Select
          value={projectId || "__none__"}
          onValueChange={(value) => onProjectChange(value === "__none__" ? "" : value)}
        >
          <SelectTrigger aria-label="Dự án">
            <SelectValue placeholder="Chọn dự án" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {projectRequired ? null : (
                <SelectItem value="__none__">-- Không phân bổ dự án --</SelectItem>
              )}
              {projects.map((project) => (
                <SelectItem key={relationId(project, "id")} value={relationId(project, "id")}>
                  {optionName(project)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {projectRequired && projects.length === 0 ? (
          <FieldError>Khách hàng này chưa có dự án để liên kết.</FieldError>
        ) : null}
      </Field>
    </>
  );
}

export function formatMoneyDisplay(rawVal: string): string {
  const digits = rawVal.replace(/[^0-9-]/g, "");
  if (!digits) return "";
  try {
    return `${new Intl.NumberFormat("vi-VN").format(BigInt(digits))} ₫`;
  } catch {
    return rawVal;
  }
}

export function MoneyField({
  label: fieldLabel,
  value,
  onChange,
  error,
  ...props
}: Omit<ComponentProps<typeof Input>, "onChange" | "value"> & {
  label: string;
  value: string;
  onChange: (rawMinor: string) => void;
  error?: string;
}) {
  const generatedId = useId();
  const controlId = props.id ?? generatedId;
  const [display, setDisplay] = useState(() => formatMoneyDisplay(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDisplay(formatMoneyDisplay(value));
    }
  }, [value, focused]);

  function handleChange(val: string) {
    const rawDigits = val.replace(/[^0-9-]/g, "");
    setDisplay(val);
    onChange(rawDigits);
  }

  function handleBlur() {
    setFocused(false);
    setDisplay(formatMoneyDisplay(value));
  }

  function handleFocus() {
    setFocused(true);
    const rawDigits = value.replace(/[^0-9-]/g, "");
    setDisplay(rawDigits);
  }

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={controlId}>{fieldLabel}</FieldLabel>
      <Input
        {...props}
        id={controlId}
        value={display}
        aria-invalid={Boolean(error)}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="0 ₫"
      />
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}

export function ComboboxInput({
  label: fieldLabel,
  value,
  onChange,
  options,
  placeholder = "Nhập hoặc chọn...",
  required,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly FormRecordRow[];
  placeholder?: string;
  required?: boolean;
  error?: string;
}) {
  const generatedId = useId();
  const [open, setOpen] = useState(false);

  const currentMatch = options.find((o) => String(o.id) === value || partyName(o) === value);
  const displayVal = currentMatch ? partyName(currentMatch) : value;

  const [inputVal, setInputVal] = useState(displayVal);

  useEffect(() => {
    const match = options.find((o) => String(o.id) === value || partyName(o) === value);
    setInputVal(match ? partyName(match) : value);
  }, [value, options]);

  const filtered = options.filter((o) => {
    if (!inputVal.trim()) return true;
    const nameStr = partyName(o).toLowerCase();
    return nameStr.includes(inputVal.toLowerCase());
  });

  return (
    <Field data-invalid={Boolean(error)}>
      {fieldLabel ? <FieldLabel htmlFor={generatedId}>{fieldLabel}</FieldLabel> : null}
      <div className="relative">
        <Input
          id={generatedId}
          value={inputVal}
          placeholder={placeholder}
          required={required}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setTimeout(() => setOpen(false), 200);
          }}
          onChange={(e) => {
            const textVal = e.target.value;
            setInputVal(textVal);
            onChange(textVal);
            setOpen(true);
          }}
        />
        {open && filtered.length > 0 ? (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
            {filtered.map((item) => {
              const nameStr = partyName(item);
              const valStr = String(item.id ?? nameStr);
              return (
                <div
                  key={String(item.id)}
                  className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setInputVal(nameStr);
                    onChange(valStr);
                    setOpen(false);
                  }}
                >
                  {nameStr}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}

export function TextField({
  label: fieldLabel,
  onChange,
  error,
  ...props
}: Omit<ComponentProps<typeof Input>, "onChange"> & {
  label: string;
  onChange?: (value: string) => void;
  error?: string;
}) {
  const generatedId = useId();
  const controlId = props.id ?? generatedId;
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={controlId}>{fieldLabel}</FieldLabel>
      <Input
        {...props}
        id={controlId}
        aria-invalid={Boolean(error)}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
      />
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}
