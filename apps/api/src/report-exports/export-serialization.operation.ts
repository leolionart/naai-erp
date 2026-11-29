import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import {
  type createAccountantWorkbook,
  workbookSheetToCsv,
  type WorkbookCell,
  type WorkbookSheet,
} from "@naai-erp/domain";
import type { PoolClient } from "pg";
import type { ReportExportContext } from "./report-export.types.js";
import type { PgReportExportStore } from "./pg-report-export.store.js";
import { cell, normalizeZipTimestamps } from "./pg-report-export.store.shared.js";

export function csvOperation(this: PgReportExportStore, sheets: readonly WorkbookSheet[]) {
  const columns = [
    { key: "sheet", label: "Sheet" },
    { key: "row", label: "Row" },
    { key: "key", label: "Key" },
    { key: "value", label: "Value" },
    { key: "format", label: "Format" },
  ] as const;
  const rows: Record<string, WorkbookCell>[] = [];
  for (const sheet of sheets) {
    if (sheet.rows.length === 0)
      rows.push({
        sheet: cell(sheet.name),
        row: cell(0, "integer"),
        key: cell(null),
        value: cell(null),
        format: cell("text"),
      });
    sheet.rows.forEach((row, index) =>
      Object.entries(row)
        .sort()
        .forEach(([key, value]) =>
          rows.push({
            sheet: cell(sheet.name),
            row: cell(index + 1, "integer"),
            key: cell(key),
            value: cell(value.value, value.format),
            format: cell(value.format ?? "text"),
          }),
        ),
    );
  }
  return workbookSheetToCsv({
    key: "accountant_export",
    name: "Accountant Export",
    columns,
    rows,
  });
}
export async function xlsxOperation(
  this: PgReportExportStore,
  workbook: ReturnType<typeof createAccountantWorkbook>,
) {
  const book = new ExcelJS.Workbook();
  book.creator = "NAAI ERP";
  book.created = new Date("2000-01-01T00:00:00.000Z");
  book.modified = book.created;
  book.calcProperties.fullCalcOnLoad = false;
  for (const sheet of workbook.sheets) {
    const ws = book.addWorksheet(sheet.name, { properties: { defaultRowHeight: 20 } });
    ws.columns = sheet.columns.map((x) => ({
      header: x.label,
      key: x.key,
      width: Math.max(16, x.label.length + 4),
    }));

    // Add rows and format numbers
    for (const row of sheet.rows) {
      const addedRow = ws.addRow(
        Object.fromEntries(
          sheet.columns.map((x) => {
            let val = row[x.key]?.value ?? null;
            const fmt = row[x.key]?.format;
            if (
              val !== null &&
              (fmt === "money_minor" || fmt === "integer" || (!isNaN(Number(val)) && val !== ""))
            ) {
              if (
                typeof val === "string" &&
                /^-?\d+$/.test(val) &&
                BigInt(val) <= BigInt(Number.MAX_SAFE_INTEGER) &&
                BigInt(val) >= BigInt(Number.MIN_SAFE_INTEGER)
              )
                val = Number(val);
            }
            return [x.key, val];
          }),
        ),
      );

      // Apply number formats
      sheet.columns.forEach((col, index) => {
        const cellInfo = row[col.key];
        const fmt = cellInfo?.format;
        const excelCell = addedRow.getCell(index + 1);

        if (fmt === "money_minor") excelCell.numFmt = '#,##0 "₫";[Red]-#,##0 "₫"';
        else if (fmt === "integer" || typeof excelCell.value === "number")
          excelCell.numFmt = "#,##0";
        if (/date|_on$|_at$/.test(col.key)) excelCell.numFmt = "yyyy-mm-dd";
        excelCell.alignment = { vertical: "top", wrapText: true };
      });
    }

    // Beautiful header formatting
    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF4F81BD" }, // Nice corporate blue
    };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };

    ws.views = [{ state: "frozen", ySplit: 1 }];
    if (sheet.columns.length)
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: sheet.columns.length },
      };
    ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    ws.pageSetup.printTitlesRow = "1:1";
    if (sheet.name === "Summary") {
      ws.eachRow((row, rowNumber) => {
        if (rowNumber > 1 && /review|unresolved/i.test(String(row.getCell(2).value ?? "")))
          row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE699" } };
      });
    }

    // Auto-fit column widths based on content
    ws.columns?.forEach((column) => {
      let maxLength = 0;
      column.eachCell?.({ includeEmpty: true }, (cellVal) => {
        const columnLength = cellVal && cellVal.value ? cellVal.value.toString().length : 10;
        if (columnLength > maxLength) {
          maxLength = columnLength;
        }
      });
      column.width = maxLength < 10 ? 10 : Math.min(maxLength + 2, 60);
    });
  }
  return normalizeZipTimestamps(Buffer.from(await book.xlsx.writeBuffer()));
}
export async function auditOperation(
  this: PgReportExportStore,
  client: PoolClient,
  c: ReportExportContext,
  type: string,
  key: string,
  version: number,
  action: string,
  before: unknown,
  after: unknown,
) {
  await client.query(
    `insert into resource_audit_events(organization_id,id,resource_type,resource_key,resource_version,action,actor_id,correlation_id,before_state,after_state) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      c.organizationId,
      randomUUID(),
      type,
      key,
      version,
      action,
      c.actorId,
      c.correlationId,
      before,
      after,
    ],
  );
}
