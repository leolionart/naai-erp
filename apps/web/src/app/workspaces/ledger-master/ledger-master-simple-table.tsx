"use client";

import type { ReactNode } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type ApiRow, display, field } from "./ledger-master-queries";

export function LabeledField({
  label,
  children,
}: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </Field>
  );
}

export function SimpleTable({
  columns,
  rows,
  selected,
  onSelect,
  amountColumns = new Set<string>(),
}: {
  columns: readonly string[];
  rows: ApiRow[];
  selected?: ApiRow;
  onSelect?: (row: ApiRow) => void;
  amountColumns?: ReadonlySet<string>;
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column} className={amountColumns.has(column) ? "text-right" : ""}>
                {column}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow
              key={String(field(row, "id", "code") ?? index)}
              data-state={row === selected ? "selected" : undefined}
              className={onSelect ? "cursor-pointer" : undefined}
              onClick={() => onSelect?.(row)}
              onKeyDown={(event) => {
                if (onSelect && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  onSelect(row);
                }
              }}
              tabIndex={onSelect ? 0 : undefined}
              aria-selected={onSelect ? row === selected : undefined}
            >
              {columns.map((column) => (
                <TableCell
                  key={column}
                  className={amountColumns.has(column) ? "text-right tabular-nums" : ""}
                >
                  {display(
                    field(
                      row,
                      column,
                      column.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
                    ),
                    amountColumns.has(column),
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length ? null : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Chưa có dữ liệu</EmptyTitle>
            <EmptyDescription>Không có bản ghi cho bộ lọc hiện tại.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
