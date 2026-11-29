import type {
  AccountantExportContract,
  AccountantReportKindContract,
  ReportSnapshotContract,
} from "@naai-erp/contracts";

export type ExportFormat = "csv" | "xlsx";
export type DirectWorkbookKind = "sales" | "purchase" | "management";
export type DirectWorkbookOption = Readonly<{
  kind: DirectWorkbookKind;
  title: string;
  description: string;
  path: string;
  fallbackName: string;
}>;

export const currentYear = new Date().getFullYear();

export const directWorkbookOptions: readonly DirectWorkbookOption[] = [
  {
    kind: "sales",
    title: "Hóa đơn bán ra",
    description:
      "BRTT78 giữ dữ liệu hóa đơn điện tử gốc; Bảng kê bán ra chuẩn hóa theo dòng để kế toán kiểm tra.",
    path: "accounting-list-exports/sales-invoices",
    fallbackName: "hoa-don-ban-ra",
  },
  {
    kind: "purchase",
    title: "Hóa đơn mua vào & chi phí",
    description:
      "MVTT78 chỉ chứa hóa đơn điện tử; bảng chuẩn hóa vẫn giữ riêng các chi phí không có hóa đơn.",
    path: "accounting-list-exports/purchase-invoices-expenses",
    fallbackName: "hoa-don-mua-vao-chi-phi",
  },
  {
    kind: "management",
    title: "Workbook quản trị tổng hợp",
    description:
      "Tổng hợp doanh thu, công nợ, chi phí và chỉ số theo kỳ; có thêm các sheet đối soát công thức Excel (giá trị backend, công thức SUMIFS, chênh lệch và PASS/CHECK). Payroll/bonus chưa được hỗ trợ sẽ được công khai trong sheet Controls.",
    path: "accounting-list-exports/management-workbook",
    fallbackName: "quan-tri-tong-hop",
  },
];

export const reportLabels: Record<AccountantReportKindContract, string> = {
  profit_and_loss: "Báo cáo kết quả kinh doanh",
  balance_sheet: "Bảng cân đối kế toán",
  direct_cash_flow: "Dòng tiền trực tiếp",
  vat_reconciliation: "Đối soát VAT",
  tax_expense_review: "Rà soát chi phí thuế",
};

export const demoSnapshot: ReportSnapshotContract = {
  schemaVersion: 1,
  id: "snapshot-demo-2026-07",
  version: 1,
  organizationId: "naai",
  reportKind: "profit_and_loss",
  period: { startsOn: "2026-07-01", endsOn: "2026-07-31", asOfDate: "2026-07-31" },
  dimensions: {},
  accountingBasis: "accrual",
  framework: "VAS management pack",
  formulaVersions: { profit_and_loss: "pnl-v1" },
  mappingVersions: { account_mapping: "map-v3" },
  ledgerCutoff: {
    throughDate: "2026-07-31",
    maxPostedAt: "2026-08-02T10:30:00.000Z",
    journalCount: 42,
    lineCount: 126,
    sourceFingerprint: "demo-erp650-ledger-cutoff",
  },
  sourceManifest: [{ resource: "journal_lines", count: 126 }],
  mappings: [
    { sourceKey: "511", targetKey: "net_revenue", status: "mapped", mappingVersionId: "map-v3" },
    { sourceKey: "6428", status: "review_required", reason: "Chưa chốt phân loại chi phí khác" },
  ],
  unresolvedItems: [
    {
      code: "UNMAPPED_ACCOUNT",
      severity: "warning",
      sourceIds: ["6428"],
      message: "Tài khoản 6428 cần kế toán xác nhận.",
    },
  ],
  state: "captured",
  readiness: "review_required",
  canonicalRequestJson: '{"reportKind":"profit_and_loss"}',
  canonicalResultJson: '{"currency":"VND","netRevenueMinor":"42000000000"}',
  requestHash: "req-demo-erp650",
  resultHash: "result-demo-erp650",
  snapshotHash: "snapshot-demo-erp650",
  createdAt: "2026-08-03T09:15:00.000Z",
  createdBy: "finance-demo",
};

export const demoExport: AccountantExportContract = {
  schemaVersion: 1,
  id: "export-demo-2026-07",
  version: 1,
  snapshotId: demoSnapshot.id,
  snapshotVersion: 1,
  snapshot: demoSnapshot,
  format: "xlsx",
  workbookHash: "workbook-demo-erp650",
  contentHash: "content-demo-erp650",
  sizeBytes: "24576",
  mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  filename: "profit-and-loss-2026-07-v1.xlsx",
  state: "generated",
  isFinal: false,
  createdAt: "2026-08-03T09:20:00.000Z",
  createdBy: "finance-demo",
  downloadUrl: "/accountant-exports/export-demo-2026-07/versions/1/download",
};

export function filterAccountantExportsByFormat(
  items: readonly AccountantExportContract[],
  format: "all" | ExportFormat,
): readonly AccountantExportContract[] {
  return format === "all" ? items : items.filter((item) => item.format === format);
}

export function resolveDirectWorkbookFilename(
  option: DirectWorkbookOption,
  startsOn: string,
  endsOn: string,
  contentDisposition: string | null,
): string {
  const serverFilename = contentDisposition?.match(/filename="?([^";]+)"?/i)?.[1];
  return serverFilename ?? `naai-erp-${option.fallbackName}-${startsOn}_${endsOn}.xlsx`;
}

export function buildAccountantExportDownloadFilename(item: AccountantExportContract): string {
  return `${item.snapshot.reportKind}-${item.snapshot.period.asOfDate}-v${item.version}.${item.format}`;
}
