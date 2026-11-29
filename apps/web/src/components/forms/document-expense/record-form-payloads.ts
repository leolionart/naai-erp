import { INBOUND_CATEGORIES, getCategoryName } from "../category-catalog-defaults";
import { normalizeExistingAllocations } from "../record-allocation-normalizer";
import type { CatalogCategory, FormRecordRow } from "./accounting-reference-options";
import { canonicalRelationshipDimensions } from "./party-project-dimensions";

export function resolveDocumentDueDateError(
  documentDate: string,
  dueDate: string,
): string | undefined {
  return dueDate && dueDate < documentDate
    ? "Hạn thanh toán không được trước ngày hóa đơn."
    : undefined;
}

export function resolveAllocationAmountError(
  existingAllocationsCount: number,
  initialNetMinor: string,
  netMinor: string,
  entityLabel: "Hóa đơn" | "Chi phí",
): string {
  return existingAllocationsCount > 1 && initialNetMinor !== "" && netMinor !== initialNetMinor
    ? `${entityLabel} có nhiều phân bổ. Hãy chỉnh phân bổ chi tiết trước khi thay đổi thành tiền.`
    : "";
}

export function isDocumentSubmitDisabled(input: {
  busy: boolean;
  dueDateError?: string;
  allocationAmountError: string;
  isPurchase: boolean;
  projectId: string;
  financialAccountId: string;
}): boolean {
  return (
    input.busy ||
    Boolean(input.dueDateError) ||
    Boolean(input.allocationAmountError) ||
    (!input.isPurchase && !input.projectId) ||
    (input.isPurchase && !input.financialAccountId)
  );
}

export function isExpenseSubmitDisabled(input: {
  busy: boolean;
  allocationAmountError: string;
  costClass: string;
  projectId: string;
  freelancerPartyId: string;
  dueDate: string;
}): boolean {
  return (
    input.busy ||
    Boolean(input.allocationAmountError) ||
    (input.costClass === "freelancer" &&
      (!input.projectId || !input.freelancerPartyId || !input.dueDate))
  );
}

export function buildDocumentMetadataPayload(input: {
  partyId: string;
  projectId: string;
  category: string;
  reason: string;
  metadataDescription: string;
}): FormRecordRow {
  return {
    partyId: input.partyId || null,
    projectId: input.projectId || null,
    category: input.category || null,
    reason: input.reason || null,
    description: input.metadataDescription || null,
  };
}

export function buildDocumentDraftPayload(input: {
  type: string;
  documentNumber: string;
  series: string;
  fiscalYear: string;
  partyId: string;
  projectId: string;
  documentDate: string;
  dueDate: string;
  currency: string;
  netMinor: string;
  taxMinor: string;
  grossMinor: string;
  controlAccountCode: string;
  isPurchase: boolean;
  financialAccountId: string;
  reason: string;
  category: string;
  lineDescription: string;
  quantity: string;
  unitPriceMinor: string;
  primaryAccountCode: string;
  taxAccountCode: string;
  taxCode: string;
  initialLine?: FormRecordRow;
  initialDims: Record<string, unknown>;
  existingAllocations: readonly FormRecordRow[];
  remainingLines: readonly FormRecordRow[];
  generateAllocationId?: () => string;
}): FormRecordRow {
  const selectedCategory = input.category === "__none__" ? "" : input.category;
  const allocationDimensions = canonicalRelationshipDimensions(
    input.initialDims,
    {},
    input.projectId,
  );
  const createId = input.generateAllocationId ?? (() => crypto.randomUUID());

  return {
    type: input.type,
    documentNumber: input.documentNumber,
    series: input.series || null,
    fiscalYear: Number(input.fiscalYear),
    partyId: input.partyId,
    documentDate: input.documentDate,
    dueDate: input.dueDate || input.documentDate,
    currency: input.currency,
    netMinor: input.netMinor || "0",
    taxMinor: input.taxMinor || "0",
    grossMinor: input.grossMinor || "0",
    controlAccountCode: input.controlAccountCode,
    ...(input.isPurchase && input.financialAccountId
      ? {
          fundingSource: {
            type: "financial_account",
            financialAccountId: input.financialAccountId,
          },
        }
      : {}),
    reason: input.reason || null,
    lines: [
      {
        ...(input.initialLine ?? {}),
        lineNumber: 1,
        description: input.lineDescription,
        quantity: input.quantity || "1",
        unitPriceMinor: input.unitPriceMinor || input.grossMinor || "0",
        netMinor: input.netMinor || "0",
        taxMinor: input.taxMinor || "0",
        grossMinor: input.grossMinor || "0",
        primaryAccountCode: input.primaryAccountCode,
        taxAccountCode: input.taxAccountCode || undefined,
        taxCode: input.taxCode || undefined,
        categoryCode: selectedCategory || undefined,
        dimensions: Object.fromEntries(
          Object.entries((input.initialLine?.dimensions as FormRecordRow | undefined) ?? {}).filter(
            ([key]) => key !== "category",
          ),
        ),
        allocations: input.existingAllocations.length
          ? normalizeExistingAllocations(input.existingAllocations, input.netMinor, (dims) =>
              canonicalRelationshipDimensions(dims, {}, input.projectId),
            )
          : [
              {
                id: createId(),
                amountMinor: input.netMinor || "0",
                dimensions: allocationDimensions,
              },
            ],
      },
      ...input.remainingLines,
    ],
  };
}

export function resolveExpensePostingAccountCode(input: {
  initial?: FormRecordRow;
  postingAccountCode: string;
  category: string;
  catalogCategories: readonly CatalogCategory[];
}): string {
  if (input.initial) return input.postingAccountCode;
  return (
    input.catalogCategories.find((item) => item.code === input.category)?.defaultAccountCode ??
    INBOUND_CATEGORIES.find((item) => item.code === input.category)?.defaultAccount ??
    input.postingAccountCode
  );
}

export function buildExpenseMetadataPayload(input: {
  category: string;
  payeePartyId: string;
  payees: readonly FormRecordRow[];
  businessPurpose: string;
}): FormRecordRow {
  return {
    category: input.category,
    payeePartyId: input.payees.some((payee) => String(payee.id) === input.payeePartyId)
      ? input.payeePartyId
      : null,
    businessPurpose: input.businessPurpose,
  };
}

export function buildExpenseDraftPayload(input: {
  expenseClass: string;
  costClass: string;
  freelancerPartyId: string;
  dueDate: string;
  projectId: string;
  category: string;
  payeePartyId: string;
  payees: readonly FormRecordRow[];
  employeePartyId: string;
  expenseDate: string;
  businessPurpose: string;
  currency: string;
  netMinor: string;
  vatMinor: string;
  grossMinor: string;
  counterAccountCode: string;
  derivedPostingAccountCode: string;
  initialLine?: FormRecordRow;
  initialDims: Record<string, unknown>;
  existingAllocations: readonly FormRecordRow[];
  remainingLines: readonly FormRecordRow[];
  generateAllocationId?: () => string;
}): FormRecordRow {
  const allocationDimensions = canonicalRelationshipDimensions(
    input.initialDims,
    { category: input.category, fundingSource: input.counterAccountCode },
    input.projectId,
  );
  const createId = input.generateAllocationId ?? (() => crypto.randomUUID());

  return {
    expenseClass: input.expenseClass,
    ...(input.costClass === "freelancer"
      ? {
          costClass: input.costClass,
          freelancerPartyId: input.freelancerPartyId,
          dueDate: input.dueDate,
          projectId: input.projectId,
        }
      : {}),
    category: input.category,
    payeePartyId:
      input.costClass === "freelancer"
        ? input.freelancerPartyId
        : input.payees.some((payee) => String(payee.id) === input.payeePartyId)
          ? input.payeePartyId
          : null,
    employeePartyId: input.employeePartyId || null,
    expenseDate: input.expenseDate,
    businessPurpose: input.businessPurpose,
    currency: input.currency,
    netMinor: input.netMinor || "0",
    vatMinor: input.vatMinor || "0",
    grossMinor: input.grossMinor || "0",
    counterAccountCode: input.counterAccountCode,
    lines: [
      {
        ...(input.initialLine ?? {}),
        lineNumber: 1,
        description:
          input.businessPurpose || getCategoryName(input.category) || "Chi phí doanh nghiệp",
        postingAccountCode: input.derivedPostingAccountCode,
        expenseCategoryCode: input.category,
        ...(BigInt(input.vatMinor || "0") > 0n ? { vatAccountCode: "1331-VAT" } : {}),
        netMinor: input.netMinor || "0",
        vatMinor: input.vatMinor || "0",
        grossMinor: input.grossMinor || "0",
        dimensions: {
          ...((input.initialLine?.dimensions as FormRecordRow | undefined) ?? {}),
          category: input.category,
        },
        allocations: input.existingAllocations.length
          ? normalizeExistingAllocations(input.existingAllocations, input.netMinor, (dims) =>
              canonicalRelationshipDimensions(dims, allocationDimensions, input.projectId),
            )
          : [
              {
                id: createId(),
                amountMinor: input.netMinor || "0",
                dimensions: allocationDimensions,
              },
            ],
      },
      ...input.remainingLines,
    ],
  };
}
