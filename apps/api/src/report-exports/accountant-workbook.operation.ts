import { jsonSafe } from "./report-export-list.queries.js";
import {
  canonicalJson,
  createAccountantWorkbook,
  type ReportSnapshot,
  type WorkbookCell,
  type WorkbookSheet,
} from "@naai-erp/domain";
import type { ReportExportContext } from "./report-export.types.js";
import type { PgReportExportStore } from "./pg-report-export.store.js";
import { cell } from "./pg-report-export.store.shared.js";

export async function workbookOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  snapshot: ReportSnapshot,
) {
  const result = JSON.parse(snapshot.canonicalResultJson) as Record<string, unknown>;
  const summary: WorkbookSheet = {
    key: "summary",
    name: "Summary",
    columns: [
      { key: "field", label: "Field" },
      { key: "value", label: "Value" },
    ],
    rows: [
      ["Snapshot ID", snapshot.id],
      ["Version", snapshot.version],
      ["Report kind", snapshot.reportKind],
      ["Readiness", snapshot.readiness],
      ["As of date", snapshot.period.asOfDate],
      ["Result hash", snapshot.resultHash],
    ].map(([k, v]) => ({ field: cell(k), value: cell(v) })),
  };
  const reportRows: Record<string, WorkbookCell>[] = [];

  if (
    ["profit_and_loss", "balance_sheet", "direct_cash_flow", "vat_reconciliation"].includes(
      snapshot.reportKind,
    )
  ) {
    const lines = Array.isArray(result.rows)
      ? result.rows
      : Array.isArray(result.lines)
        ? result.lines
        : [];
    reportRows.push({ path: cell("Chỉ tiêu"), value: cell("Số tiền"), code: cell("Mã") });
    for (const line of lines as Record<string, unknown>[]) {
      reportRows.push({
        path: cell((line.label as string) ?? ""),
        value: cell((line.amountMinor as string) ?? ""),
        code: cell((line.lineCode as string) ?? ""),
      });
    }

    reportRows.push({ path: cell("---"), value: cell("---"), code: cell("---") });

    if (result.totalMinor !== undefined) {
      reportRows.push({
        path: cell("Tổng cộng"),
        value: cell(result.totalMinor as string),
        code: cell("TOTAL"),
      });
    }

    if (result.equation) {
      const eq = result.equation as Record<string, string | number | boolean>;
      reportRows.push({
        path: cell("Tổng Tài sản"),
        value: cell(eq.assetsMinor),
        code: cell("EQ.ASSETS"),
      });
      reportRows.push({
        path: cell("Tổng Nợ"),
        value: cell(eq.liabilitiesMinor),
        code: cell("EQ.LIABILITIES"),
      });
      reportRows.push({
        path: cell("Tổng Vốn chủ sở hữu"),
        value: cell(eq.equityMinor),
        code: cell("EQ.EQUITY"),
      });
      reportRows.push({
        path: cell("Chênh lệch"),
        value: cell(eq.differenceMinor),
        code: cell("EQ.DIFF"),
      });
      reportRows.push({
        path: cell("Cân bằng"),
        value: cell(eq.balanced ? "TRUE" : "FALSE"),
        code: cell("EQ.BALANCED"),
      });
    }

    if (result.operatingCashFlowMinor !== undefined) {
      reportRows.push({
        path: cell("Dòng tiền kinh doanh"),
        value: cell(result.operatingCashFlowMinor as string),
        code: cell("CASH.OP"),
      });
      reportRows.push({
        path: cell("Dòng tiền đầu tư"),
        value: cell(result.investingCashFlowMinor as string),
        code: cell("CASH.INV"),
      });
      reportRows.push({
        path: cell("Dòng tiền tài chính"),
        value: cell(result.financingCashFlowMinor as string),
        code: cell("CASH.FIN"),
      });
      reportRows.push({
        path: cell("Thay đổi tiền thuần"),
        value: cell(result.netCashMovementMinor as string),
        code: cell("CASH.NET"),
      });
      reportRows.push({
        path: cell("Tiền đầu kỳ"),
        value: cell(result.openingCashMinor as string),
        code: cell("CASH.OPEN"),
      });
      reportRows.push({
        path: cell("Tiền cuối kỳ"),
        value: cell(result.closingCashMinor as string),
        code: cell("CASH.CLOSE"),
      });
    }

    if (result.totals) {
      const t = result.totals as Record<string, unknown>;
      for (const [k, v] of Object.entries(t)) {
        reportRows.push({
          path: cell(`Tổng: ${k}`),
          value: cell(v as string),
          code: cell(`TOTAL.${k}`),
        });
      }
    }
    if (result.controls) {
      const c = result.controls as Record<string, unknown>;
      for (const [k, v] of Object.entries(c)) {
        reportRows.push({
          path: cell(`Kiểm soát: ${k}`),
          value: cell(v as string),
          code: cell(`CTRL.${k}`),
        });
      }
    }
  } else {
    // Fallback for unknown reports
    const flat: Record<string, unknown>[] = [];
    const walk = (v: unknown, path: string) => {
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === "object")
        Object.entries(v)
          .sort()
          .forEach(([k, x]) => walk(x, path ? `${path}.${k}` : k));
      else flat.push({ path, value: v });
    };
    walk(result, "");
    reportRows.push(...flat.map((x) => ({ path: cell(x.path), value: cell(x.value) })));
  }

  const report: WorkbookSheet = {
    key: "report",
    name: "Report",
    columns: [
      { key: "code", label: "Mã" },
      { key: "path", label: "Chỉ tiêu" },
      { key: "value", label: "Số tiền" },
    ],
    rows: reportRows,
  };
  const mapping: WorkbookSheet = {
    key: "mapping",
    name: "Mapping",
    columns: [
      { key: "source", label: "Source key" },
      { key: "target", label: "Target key" },
      { key: "version", label: "Mapping version" },
      { key: "status", label: "Status" },
      { key: "reason", label: "Reason" },
    ],
    rows: snapshot.mappings.map((x) => ({
      source: cell(x.sourceKey),
      target: cell(x.targetKey),
      version: cell(x.mappingVersionId),
      status: cell(x.status),
      reason: cell(x.reason),
    })),
  };
  const unresolved: WorkbookSheet = {
    key: "unresolved",
    name: "Unresolved",
    columns: [
      { key: "code", label: "Code" },
      { key: "severity", label: "Severity" },
      { key: "sourceIds", label: "Source IDs" },
      { key: "message", label: "Message" },
    ],
    rows: snapshot.unresolvedItems.map((x) => ({
      code: cell(x.code),
      severity: cell(x.severity),
      sourceIds: cell(x.sourceIds.join(";")),
      message: cell(x.message),
    })),
  };
  const source: WorkbookSheet = {
    key: "source",
    name: "Source",
    columns: [
      { key: "field", label: "Field" },
      { key: "value", label: "Value" },
    ],
    rows: [
      ...Object.entries(snapshot.ledgerCutoff).map(([k, v]) => ({
        field: cell(`ledgerCutoff.${k}`),
        value: cell(v),
      })),
      ...snapshot.sourceManifest.map((item, index) => ({
        field: cell(`sourceManifest[${index}]`),
        value: cell(canonicalJson(item)),
      })),
    ],
  };
  return createAccountantWorkbook({
    snapshot,
    title: `${snapshot.reportKind} ${snapshot.period.asOfDate}`,
    currency: String(result.currency ?? "VND"),
    sheets: [
      summary,
      report,
      mapping,
      unresolved,
      source,
      ...(await this.accountingSheets(c, snapshot)),
    ],
  });
}
export function tableSheetOperation(
  this: PgReportExportStore,
  key: string,
  name: string,
  rows: Record<string, unknown>[],
  fallback: string[],
): WorkbookSheet {
  const keys = [...new Set([...fallback, ...rows.flatMap((row) => Object.keys(row))])];
  return {
    key,
    name,
    columns: keys.map((x) => ({ key: x, label: x })),
    rows: rows.map((row) =>
      Object.fromEntries(
        keys.map((x) => [
          x,
          cell(
            row[x] && typeof row[x] === "object" ? canonicalJson(jsonSafe(row[x])) : row[x],
            x.toLowerCase().endsWith("minor") || x.endsWith("_minor") ? "money_minor" : "text",
          ),
        ]),
      ),
    ),
  };
}
