import type { PortableRowEnvelopeContract } from "@naai-erp/contracts";
import { stringValue } from "./erp851-staging-source.js";

export const externalReference = (externalId: string) =>
  [{ system: "erp851-staging", externalId }] as const;
export const createRow = (
  rowNumber: number,
  sourceId: string,
  data: PortableRowEnvelopeContract["data"],
  relationships: PortableRowEnvelopeContract["relationships"] = {},
): PortableRowEnvelopeContract => ({
  rowNumber,
  operation: "create",
  externalReferences: externalReference(sourceId),
  relationships,
  data,
});

export const json = (value: unknown) => JSON.stringify(value);
export const integer = (value: unknown) => stringValue(value || 0);

export const expenseClass = (categoryValue: unknown) => {
  const category = stringValue(categoryValue).toLocaleLowerCase("vi");
  if (category.includes("lương") || category.includes("thưởng")) return "payroll_personnel";
  if (category.includes("phí ngân hàng")) return "bank_fee";
  if (category.includes("thuế")) return "tax_payment";
  return "non_documented";
};
