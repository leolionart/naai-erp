import ExcelJS from "exceljs";
import type { ManagementWorkbookInput } from "./management-workbook-types.js";
import { addCoreManagementSheets } from "./management-workbook-core-sheets.js";
import { addManagementCheckSheets } from "./management-workbook-check-sheets.js";
import { addDashboardSheets } from "./management-workbook-dashboard-sheets.js";
import { addControlsSheet } from "./management-workbook-controls-sheet.js";

export * from "./management-workbook-types.js";

export function createManagementWorkbook(input: ManagementWorkbookInput) {
  const book = new ExcelJS.Workbook();
  book.creator = "NAAI ERP";
  book.created = new Date("2000-01-01T00:00:00.000Z");
  book.modified = book.created;
  book.calcProperties.fullCalcOnLoad = true;

  addCoreManagementSheets(book, input);
  addManagementCheckSheets(book, input);
  addDashboardSheets(book, input);
  addControlsSheet(book, input);

  return book;
}
