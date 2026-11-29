import { readFile } from "node:fs/promises";
import type { SourceRecord, SourceTable } from "./erp851-staging-types.js";

export const stringValue = (value: unknown) => (value == null ? "" : String(value).trim());

export const loadInspectionTables = async (path: string) => {
  const tables = new Map<string, SourceTable>();
  for (const line of (await readFile(path, "utf8")).split(/\r?\n/)) {
    if (!line.includes('"kind":"table"')) continue;
    const item = JSON.parse(line) as { kind: string; sheet?: string; values?: unknown[][] };
    if (item.kind === "table" && item.sheet && item.values)
      tables.set(item.sheet, { values: item.values });
  }
  return tables;
};

export const records = (
  tables: ReadonlyMap<string, SourceTable>,
  sheetName: string,
): SourceRecord[] => {
  const table = tables.get(sheetName);
  if (!table?.values.length) throw new Error(`ERP851_SOURCE_SHEET_MISSING:${sheetName}`);
  const headers = table.values[0]!.map(stringValue);
  return table.values
    .slice(1)
    .map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? null])));
};
