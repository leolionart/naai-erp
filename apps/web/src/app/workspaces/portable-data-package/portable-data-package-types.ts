export type SheetInventory = Readonly<{
  resourceType: string;
  sheetName?: string;
  excluded: boolean;
  exclusionReason?: string;
  rowCount: number;
  mutability: string;
}>;
export type RowResult = Readonly<{
  sheetName: string;
  resourceType: string;
  rowNumber: number;
  stableId?: string;
  operation: string;
  disposition: "ready" | "invalid" | "conflict" | "unchanged";
  issues: readonly Readonly<{ code: string; message: string; field?: string; severity: string }>[];
}>;
export type ImportRecord = Readonly<{
  importId: string;
  packageId: string;
  state: string;
  workbookSha256: string;
  inventory?: Readonly<{
    valid: boolean;
    issues: readonly Readonly<{ code: string; message: string }>[];
    sheets: readonly SheetInventory[];
  }>;
  dryRunId?: string;
  dryRun?: Readonly<{
    valid: boolean;
    mutationCount: number;
    totals: Readonly<{
      sheets: number;
      rows: number;
      ready: number;
      invalid: number;
      conflicts: number;
      unchanged: number;
    }>;
    sheetInventory: readonly SheetInventory[];
    rows: readonly RowResult[];
  }>;
  commitResult?: Readonly<{
    committed: boolean;
    applied: number;
    unchanged: number;
    failed: number;
  }>;
}>;
export type ExportRecord = Readonly<{
  packageId: string;
  filename: string;
  sizeBytes: number;
  contentHash: string;
  manifest: Readonly<{
    totalSheetCount: number;
    totalRowCount: number;
    sheets: readonly SheetInventory[];
  }>;
}>;
export type BackupHistoryRecord = Readonly<{
  packageId: string;
  filename: string;
  asOf: string;
  generatedAt: string;
  sizeBytes: number;
  contentHash: string;
  contentPrunedAt?: string;
}>;
