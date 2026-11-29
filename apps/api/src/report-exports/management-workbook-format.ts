import type ExcelJS from "exceljs";
import type { ManagementWorkbookInput } from "./management-workbook-types.js";

export const HEADER_FILL = "FF17365D";
export const TOTAL_FILL = "FFD9EAF7";
export const MONEY_FORMAT = "#,##0;[Red](#,##0);-";
export const DATE_FORMAT = "dd/mm/yyyy";

export const exactMoney = (value: string) => {
  if (!/^-?\d+$/.test(value)) throw new Error(`INVALID_EXACT_AMOUNT:${value}`);
  const amount = Number(value);
  if (!Number.isSafeInteger(amount)) throw new Error(`UNSAFE_EXCEL_AMOUNT:${value}`);
  return amount;
};
export const optionalMoney = (value: string | undefined) =>
  value == null ? null : exactMoney(value);

export const typedDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`INVALID_DATE:${value}`);
  const result = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(result.valueOf())) throw new Error(`INVALID_DATE:${value}`);
  return result;
};

export const title = (
  sheet: ExcelJS.Worksheet,
  input: ManagementWorkbookInput,
  label: string,
  columns: number,
) => {
  sheet.mergeCells(1, 1, 1, columns);
  sheet.getCell(1, 1).value = label;
  sheet.getCell(1, 1).font = { bold: true, size: 16, color: { argb: HEADER_FILL } };
  sheet.mergeCells(2, 1, 2, columns);
  sheet.getCell(2, 1).value =
    `${input.organizationName} · ${input.startsOn} đến ${input.endsOn} · Chốt ${input.asOfDate}`;
  sheet.getCell(2, 1).font = { italic: true, color: { argb: "FF475569" } };
};

export const header = (sheet: ExcelJS.Worksheet, rowNumber: number, labels: readonly string[]) => {
  const row = sheet.getRow(rowNumber);
  row.values = [...labels];
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
  row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  row.height = 32;
  sheet.views = [{ state: "frozen", ySplit: rowNumber }];
  sheet.autoFilter = {
    from: { row: rowNumber, column: 1 },
    to: { row: rowNumber, column: labels.length },
  };
};

export const finish = (
  sheet: ExcelJS.Worksheet,
  widths: readonly number[],
  dateColumns: readonly number[],
  moneyColumns: readonly number[],
) => {
  const border: Partial<ExcelJS.Borders> = {
    bottom: { style: "hair", color: { argb: "FFD8E0EA" } },
    right: { style: "hair", color: { argb: "FFE7ECF2" } },
  };
  widths.forEach((width, index) => (sheet.getColumn(index + 1).width = width));
  for (const column of dateColumns) sheet.getColumn(column).numFmt = DATE_FORMAT;
  for (const column of moneyColumns) sheet.getColumn(column).numFmt = MONEY_FORMAT;
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber > 3) {
      row.alignment = { vertical: "top", wrapText: true };
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.border = border;
      });
    }
  });
  sheet.pageSetup = {
    orientation: "landscape",
    paperSize: 5 as ExcelJS.PaperSize,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.15, footer: 0.15 },
  };
  sheet.pageSetup.printTitlesRow = "1:3";
};

export const totalRow = (
  sheet: ExcelJS.Worksheet,
  firstDataRow: number,
  moneyColumns: readonly number[],
) => {
  const rowNumber = sheet.rowCount + 1;
  const row = sheet.addRow(["TỔNG CỘNG"]);
  for (const column of moneyColumns) {
    const letter = sheet.getColumn(column).letter;
    row.getCell(column).value = {
      formula:
        firstDataRow < rowNumber ? `SUM(${letter}${firstDataRow}:${letter}${rowNumber - 1})` : "0",
    };
    row.getCell(column).numFmt = MONEY_FORMAT;
  }
  row.font = { bold: true };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TOTAL_FILL } };
};
