import { describe, expect, it } from "vitest";
import {
  AccountantExportCreateDialog,
  AccountantExportDetailWorkspace,
  AccountantExportListWorkspace,
  ReportSnapshotDetailWorkspace,
} from "./report-export-workspaces";
import {
  buildAccountantExportDownloadFilename,
  demoExport,
  directWorkbookOptions,
  filterAccountantExportsByFormat,
  reportLabels,
  resolveDirectWorkbookFilename,
} from "./report-exports/report-export-catalog";

describe("report-export-workspaces facade and catalog rules", () => {
  it("re-exports all public workspace and dialog components", () => {
    expect(typeof AccountantExportListWorkspace).toBe("function");
    expect(typeof AccountantExportCreateDialog).toBe("function");
    expect(typeof AccountantExportDetailWorkspace).toBe("function");
    expect(typeof ReportSnapshotDetailWorkspace).toBe("function");
  });

  it("filters accountant exports by format and preserves report labels", () => {
    const csvExport = { ...demoExport, id: "exp-csv", format: "csv" as const };
    const all = [demoExport, csvExport];
    expect(filterAccountantExportsByFormat(all, "all")).toHaveLength(2);
    expect(filterAccountantExportsByFormat(all, "xlsx")).toEqual([demoExport]);
    expect(filterAccountantExportsByFormat(all, "csv")).toEqual([csvExport]);
    expect(reportLabels.profit_and_loss).toBe("Báo cáo kết quả kinh doanh");
  });

  it("resolves direct workbook and snapshot export download filenames", () => {
    const salesOption = directWorkbookOptions[0]!;
    expect(
      resolveDirectWorkbookFilename(
        salesOption,
        "2026-01-01",
        "2026-12-31",
        'attachment; filename="custom-sales.xlsx"',
      ),
    ).toBe("custom-sales.xlsx");
    expect(resolveDirectWorkbookFilename(salesOption, "2026-01-01", "2026-12-31", null)).toBe(
      "naai-erp-hoa-don-ban-ra-2026-01-01_2026-12-31.xlsx",
    );
    expect(buildAccountantExportDownloadFilename(demoExport)).toBe(
      "profit_and_loss-2026-07-31-v1.xlsx",
    );
  });
});
