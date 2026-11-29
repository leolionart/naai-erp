import { Inject, Injectable } from "@nestjs/common";
import type { RawListQuery } from "@naai-erp/contracts";
import {
  listAccountantExportPage,
  listReportSnapshotPage,
  toSnapshotContract,
  type SnapshotRow,
} from "./report-export-list.queries.js";
import pg from "pg";
import {
  FINANCIAL_STATEMENT_STORE,
  type FinancialStatementStore,
} from "../financial-statements/financial-statement.types.js";
import type { ReportExportContext } from "./report-export.types.js";
import { type ExportRow } from "./pg-report-export.store.shared.js";
import {
  queryOperation,
  runOperation,
  metadataOperation,
  sourceManifestOperation,
  createSnapshotOperation,
  reproduceSnapshotOperation,
} from "./snapshot-build.operation.js";
import {
  createExportOperation,
  downloadExportOperation,
  supersedeExportOperation,
  rawSnapshotOperation,
  exportContractOperation,
} from "./export-create.operation.js";
import {
  exportSalesInvoicesOperation,
  exportPurchaseInvoicesExpensesOperation,
  filteredWorkbookOperation,
} from "./filtered-export.operation.js";
import { exportManagementWorkbookOperation } from "./management-export.operation.js";
import { workbookOperation, tableSheetOperation } from "./accountant-workbook.operation.js";
import { accountingSheetsOperation } from "./accountant-sheets.operation.js";
import { csvOperation, xlsxOperation, auditOperation } from "./export-serialization.operation.js";

@Injectable()
export class PgReportExportStore {
  readonly pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  constructor(@Inject(FINANCIAL_STATEMENT_STORE) readonly reports: FinancialStatementStore) {}

  listSnapshots(c: ReportExportContext, paging: RawListQuery = {}): Promise<unknown> {
    return listReportSnapshotPage(
      this.pool,
      c.organizationId,
      (x) => this.snapshotContract(x as SnapshotRow),
      paging,
    );
  }
  async getSnapshot(c: ReportExportContext, id: string, version?: number): Promise<unknown> {
    const r = await this.pool.query(
      `select *,period_starts_on::text period_starts_on,period_ends_on::text period_ends_on
       from report_snapshots where organization_id=$1 and id=$2 and ($3::int is null or version=$3)
       order by version desc limit 1`,
      [c.organizationId, id, version ?? null],
    );
    if (!r.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
    return this.snapshotContract(r.rows[0] as SnapshotRow);
  }

  listExports(c: ReportExportContext, paging: RawListQuery = {}): Promise<unknown> {
    return listAccountantExportPage(
      this.pool,
      c.organizationId,
      (x) => this.snapshotContract(x as SnapshotRow),
      paging,
    );
  }
  async getExport(c: ReportExportContext, id: string, version?: number): Promise<unknown> {
    const r = await this.pool.query(
      `select * from accountant_exports where organization_id=$1 and id=$2 and ($3::int is null or version=$3) order by version desc limit 1`,
      [c.organizationId, id, version ?? null],
    );
    if (!r.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
    return this.exportContract(c, r.rows[0] as ExportRow);
  }
  snapshotContract = toSnapshotContract;
  query = queryOperation;
  run = runOperation;
  metadata = metadataOperation;
  sourceManifest = sourceManifestOperation;
  createSnapshot = createSnapshotOperation;
  reproduceSnapshot = reproduceSnapshotOperation;
  createExport = createExportOperation;
  downloadExport = downloadExportOperation;
  supersedeExport = supersedeExportOperation;
  rawSnapshot = rawSnapshotOperation;
  exportContract = exportContractOperation;
  exportSalesInvoices = exportSalesInvoicesOperation;
  exportPurchaseInvoicesExpenses = exportPurchaseInvoicesExpensesOperation;
  filteredWorkbook = filteredWorkbookOperation;
  exportManagementWorkbook = exportManagementWorkbookOperation;
  workbook = workbookOperation;
  tableSheet = tableSheetOperation;
  accountingSheets = accountingSheetsOperation;
  csv = csvOperation;
  xlsx = xlsxOperation;
  audit = auditOperation;
}
