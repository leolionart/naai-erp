import type { PortableSheetSchemaContract } from "@naai-erp/contracts";

export const column = (
  key: string,
  type: "string" | "integer" | "boolean" | "date" | "timestamp" | "json" = "string",
  requiredColumn = false,
) => ({ key, header: key, type, required: requiredColumn, editable: true });
export const schema = (
  resourceType: string,
  sheetName: string,
  columns: PortableSheetSchemaContract["columns"],
): PortableSheetSchemaContract => ({
  resourceType,
  sheetName,
  schemaVersion: 1,
  stableIdColumn: "stableId",
  operationColumn: "operation",
  columns,
});
