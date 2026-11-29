import ExcelJS from "exceljs";
import type {
  PortableSheetInventoryContract,
  PortableSheetSchemaContract,
} from "@naai-erp/contracts";
import { PORTABLE_DATA_PACKAGE_SCHEMA_VERSION } from "@naai-erp/contracts";
import type { Resource } from "./erp851-staging-types.js";
import { normalizeZipTimestamps } from "./erp851-staging-zip.js";

export async function buildErp851WorkbookContent(input: {
  organizationId: string;
  asOf: string;
  exportedAt: string;
  packageId: string;
  packageHash: string;
  inventory: readonly PortableSheetInventoryContract[];
  schemas: readonly PortableSheetSchemaContract[];
  resources: readonly Resource[];
}): Promise<Buffer> {
  const { packageId, packageHash, inventory, schemas, resources, asOf, exportedAt } = input;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "NAAI ERP ERP-851 converter";
  workbook.created = new Date("1980-01-01T00:00:00.000Z");
  workbook.modified = workbook.created;
  const manifestSheet = workbook.addWorksheet("_manifest");
  for (const row of [
    ["schema_version", PORTABLE_DATA_PACKAGE_SCHEMA_VERSION],
    ["package_id", packageId],
    ["organization_id", input.organizationId],
    ["as_of", asOf],
    ["exported_at", exportedAt],
    ["exported_by", "erp851-staging-converter"],
    ["package_hash", packageHash],
    [],
    [
      "resource_type",
      "sheet_name",
      "excluded",
      "exclusion_reason",
      "schema_version",
      "dependency_order",
      "mutability",
      "header_count",
      "row_count",
      "sha256",
    ],
  ])
    manifestSheet.addRow(row);
  for (const item of inventory)
    manifestSheet.addRow([
      item.resourceType,
      item.sheetName ?? null,
      item.excluded,
      item.exclusionReason ?? null,
      item.schemaVersion,
      item.dependencyOrder,
      item.mutability,
      item.headerCount ?? null,
      item.rowCount,
      item.sha256 ?? null,
    ]);
  const schemaSheet = workbook.addWorksheet("_schemas");
  schemaSheet.state = "veryHidden";
  schemaSheet.addRow(["resource_type", "schema_json"]);
  for (const item of schemas) schemaSheet.addRow([item.resourceType, JSON.stringify(item)]);
  for (const resource of resources.filter((item) => !item.inventory.excluded)) {
    const itemSchema = resource.schema!;
    const sheet = workbook.addWorksheet(itemSchema.sheetName);
    sheet.addRow([
      "operation",
      "stableId",
      "expectedResourceVersion",
      "externalReferences",
      "relationships",
      ...itemSchema.columns.map((item) => item.header),
    ]);
    for (const row of resource.rows!)
      sheet.addRow([
        row.operation,
        row.stableId ?? null,
        row.expectedResourceVersion ?? null,
        JSON.stringify(row.externalReferences),
        JSON.stringify(row.relationships),
        ...itemSchema.columns.map((item) => row.data[item.key] ?? null),
      ]);
  }
  return normalizeZipTimestamps(Buffer.from(await workbook.xlsx.writeBuffer()));
}
