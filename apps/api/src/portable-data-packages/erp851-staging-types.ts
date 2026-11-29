import type {
  PortableDataPackageManifestContract,
  PortableRowEnvelopeContract,
  PortableSheetInventoryContract,
  PortableSheetSchemaContract,
} from "@naai-erp/contracts";

export const ERP851_STAGING_SHA256 =
  "4b86f0f37ebf21067269abff34fef19ef06c245c12bf913361927fd104ce9918";
export const ERP851_CONVERTER_VERSION = 9 as const;

export type Erp851ReviewedAccountMapping = Readonly<{
  purchaseControlAccountCode: string;
  purchasePrimaryAccountCode: string;
  purchaseTaxAccountCode?: string;
  expenseOwnerCounterAccountCode: string;
  expenseCompanyCounterAccountCode: string;
  expenseUnknownCounterAccountCode?: string;
  expensePostingAccountCode: string;
  expenseVatAccountCode?: string;
}>;

export type Erp851ConverterInput = Readonly<{
  sourceWorkbookPath: string;
  organizationId: string;
  reviewedAccountMapping?: Erp851ReviewedAccountMapping;
  sourceInspectionPath?: string;
  asOf?: string;
}>;

export type Erp851ConversionResult = Readonly<{
  content: Buffer;
  manifest: PortableDataPackageManifestContract;
  sourceWorkbookSha256: string;
  controls: Readonly<{
    parties: number;
    projects: number;
    purchaseInvoices: number;
    expenses: number;
    expensesImportable: number;
    revenueActivitiesExcluded: number;
    brokenPurchaseHeadersExcluded: number;
    incompletePurchaseHeadersExcluded: number;
    sourceExceptionsExcluded: number;
    purchaseGrossMinor: string;
    expenseGrossMinor: string;
  }>;
}>;

export type SourceTable = Readonly<{ values: readonly (readonly unknown[])[] }>;
export type SourceRecord = Readonly<Record<string, unknown>>;
export type Resource = Readonly<{
  inventory: Omit<PortableSheetInventoryContract, "headerCount" | "rowCount" | "sha256">;
  schema?: PortableSheetSchemaContract;
  rows?: readonly PortableRowEnvelopeContract[];
}>;
