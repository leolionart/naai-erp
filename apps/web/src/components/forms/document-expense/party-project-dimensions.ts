import type { FormRecordRow } from "./accounting-reference-options";

export function readRecordField(source: unknown, ...keys: string[]): unknown {
  if (!source || typeof source !== "object") return undefined;
  const record = source as Record<string, unknown>;
  for (const key of keys) {
    if (key in record && record[key] !== undefined) return record[key];
  }
  return undefined;
}

export function partyName(party: FormRecordRow): string {
  return String(
    readRecordField(party, "displayName", "display_name", "name") ?? party.id ?? "Không rõ tên",
  );
}

export function optionName(item: FormRecordRow): string {
  return String(
    readRecordField(item, "name", "displayName", "display_name", "code") ?? item.id ?? "Không rõ",
  );
}

export function relationId(item: FormRecordRow, ...keys: string[]): string {
  return String(readRecordField(item, ...keys) ?? "");
}

export function initialAllocation(line?: FormRecordRow): FormRecordRow | undefined {
  return Array.isArray(line?.allocations)
    ? (line.allocations[0] as FormRecordRow | undefined)
    : undefined;
}

export function relationshipDimensions(line?: FormRecordRow): {
  allocation: FormRecordRow | undefined;
  dimensions: Record<string, unknown>;
} {
  const allocation = initialAllocation(line);
  return {
    allocation,
    dimensions: {
      ...((line?.dimensions as Record<string, unknown> | undefined) ?? {}),
      ...((allocation?.dimensions as Record<string, unknown> | undefined) ?? {}),
    },
  };
}

export function canonicalRelationshipDimensions(
  base: FormRecordRow | undefined,
  common: Record<string, unknown>,
  projectId: string,
): Record<string, unknown> {
  const dimensions: Record<string, unknown> = { ...(base ?? {}), ...common };
  delete dimensions.project;
  delete dimensions.contract;
  delete dimensions.contractId;
  delete dimensions.contract_id;
  if (projectId) dimensions.projectId = projectId;
  else delete dimensions.projectId;
  return dimensions;
}
