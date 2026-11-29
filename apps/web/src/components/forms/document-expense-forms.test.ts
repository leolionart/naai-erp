import { describe, expect, it } from "vitest";
import {
  ACCOUNT_CODES,
  CURRENCIES,
  DocumentForm,
  ExpenseForm,
  INBOUND_CATEGORIES,
  OUTBOUND_CATEGORIES,
  TAX_CODES,
  getCategoryName,
  getFundingSourceLabel,
} from "./document-expense-forms";
import { formatMoneyDisplay } from "./document-expense/monetary-and-party-fields";
import {
  canonicalRelationshipDimensions,
  partyName,
  relationshipDimensions,
} from "./document-expense/party-project-dimensions";
import {
  buildDocumentDraftPayload,
  buildDocumentMetadataPayload,
  buildExpenseDraftPayload,
  buildExpenseMetadataPayload,
  isDocumentSubmitDisabled,
  isExpenseSubmitDisabled,
  resolveAllocationAmountError,
  resolveDocumentDueDateError,
  resolveExpensePostingAccountCode,
} from "./document-expense/record-form-payloads";

describe("document-expense-forms facade and pure domain builders", () => {
  it("re-exports all public symbols and reference catalogs", () => {
    expect(typeof DocumentForm).toBe("function");
    expect(typeof ExpenseForm).toBe("function");
    expect(CURRENCIES.map((c) => c.code)).toContain("VND");
    expect(ACCOUNT_CODES.some((a) => a.code === "3388-OWNER")).toBe(true);
    expect(TAX_CODES.some((t) => t.code === "VAT10")).toBe(true);
    expect(INBOUND_CATEGORIES.length).toBeGreaterThan(0);
    expect(OUTBOUND_CATEGORIES.length).toBeGreaterThan(0);
    expect(getCategoryName("SALARY")).toContain("Lương");
  });

  it("resolves funding source labels and money display formatting", () => {
    expect(getFundingSourceLabel()).toBe("Chưa xác định nguồn thanh toán");
    expect(getFundingSourceLabel("111-CASH")).toContain("TK 111");
    expect(getFundingSourceLabel("112")).toContain("TK 112");
    expect(getFundingSourceLabel("3388-OWNER")).toContain("TK 3388");
    expect(getFundingSourceLabel("331")).toContain("TK 331");
    expect(getFundingSourceLabel("341")).toBe("Tài khoản đối ứng 341");
    expect(formatMoneyDisplay("1250000")).toContain("₫");
    expect(formatMoneyDisplay("")).toBe("");
  });

  it("normalizes party names and canonical relationship dimensions", () => {
    expect(partyName({ display_name: "Công ty A" })).toBe("Công ty A");
    const { dimensions } = relationshipDimensions({
      dimensions: { project: "legacy", region: "south" },
      allocations: [{ dimensions: { projectId: "PRJ-1", contractId: "C-1" } }],
    });
    const canonical = canonicalRelationshipDimensions(dimensions, { category: "WEB" }, "PRJ-2");
    expect(canonical).toEqual({
      region: "south",
      category: "WEB",
      projectId: "PRJ-2",
    });
  });

  it("validates submit disabled rules and builds document payloads without changing shape", () => {
    expect(resolveDocumentDueDateError("2026-07-10", "2026-07-05")).toContain("Hạn thanh toán");
    expect(resolveDocumentDueDateError("2026-07-10", "2026-07-10")).toBeUndefined();
    expect(resolveAllocationAmountError(2, "1000", "2000", "Hóa đơn")).toContain("nhiều phân bổ");

    expect(
      isDocumentSubmitDisabled({
        busy: false,
        allocationAmountError: "",
        isPurchase: false,
        projectId: "",
        financialAccountId: "",
      }),
    ).toBe(true);
    expect(
      isDocumentSubmitDisabled({
        busy: false,
        allocationAmountError: "",
        isPurchase: true,
        projectId: "",
        financialAccountId: "acc-1",
      }),
    ).toBe(false);

    expect(
      buildDocumentMetadataPayload({
        partyId: "P-1",
        projectId: "",
        category: "WEB",
        reason: "",
        metadataDescription: "Cập nhật",
      }),
    ).toEqual({
      partyId: "P-1",
      projectId: null,
      category: "WEB",
      reason: null,
      description: "Cập nhật",
    });

    const draft = buildDocumentDraftPayload({
      type: "purchase_invoice",
      documentNumber: "INV-01",
      series: "1C26T",
      fiscalYear: "2026",
      partyId: "SUP-1",
      projectId: "PRJ-1",
      documentDate: "2026-07-01",
      dueDate: "",
      currency: "VND",
      netMinor: "100000",
      taxMinor: "10000",
      grossMinor: "110000",
      controlAccountCode: "331",
      isPurchase: true,
      financialAccountId: "FA-1",
      reason: "",
      category: "__none__",
      lineDescription: "Chi tiết hóa đơn",
      quantity: "1",
      unitPriceMinor: "0",
      primaryAccountCode: "6428",
      taxAccountCode: "1331",
      taxCode: "VAT10",
      initialDims: {},
      existingAllocations: [],
      remainingLines: [],
      generateAllocationId: () => "alloc-fixed",
    });
    expect(draft.fundingSource).toEqual({
      type: "financial_account",
      financialAccountId: "FA-1",
    });
    expect(draft.dueDate).toBe("2026-07-01");
    expect((draft.lines as Record<string, unknown>[])[0]?.allocations).toEqual([
      {
        id: "alloc-fixed",
        amountMinor: "100000",
        dimensions: { projectId: "PRJ-1" },
      },
    ]);
  });

  it("validates freelancer expense rules and builds expense payloads", () => {
    expect(
      isExpenseSubmitDisabled({
        busy: false,
        allocationAmountError: "",
        costClass: "freelancer",
        projectId: "PRJ-1",
        freelancerPartyId: "",
        dueDate: "2026-07-31",
      }),
    ).toBe(true);

    expect(
      resolveExpensePostingAccountCode({
        postingAccountCode: "642-OPEX",
        category: "CUSTOM",
        catalogCategories: [
          { code: "CUSTOM", name: "Custom", isActive: true, defaultAccountCode: "6427" },
        ],
      }),
    ).toBe("6427");

    expect(
      buildExpenseMetadataPayload({
        category: "MEAL",
        payeePartyId: "unknown",
        payees: [{ id: "SUP-1" }],
        businessPurpose: "Tiếp khách",
      }),
    ).toEqual({
      category: "MEAL",
      payeePartyId: null,
      businessPurpose: "Tiếp khách",
    });

    const draft = buildExpenseDraftPayload({
      expenseClass: "contract_backed",
      costClass: "freelancer",
      freelancerPartyId: "FRL-1",
      dueDate: "2026-08-01",
      projectId: "PRJ-9",
      category: "FREELANCE_OUTSOURCE",
      payeePartyId: "",
      payees: [],
      employeePartyId: "",
      expenseDate: "2026-07-15",
      businessPurpose: "Thiết kế giao diện",
      currency: "VND",
      netMinor: "5000000",
      vatMinor: "500000",
      grossMinor: "5500000",
      counterAccountCode: "3388-OWNER",
      derivedPostingAccountCode: "642-OPEX",
      initialDims: {},
      existingAllocations: [],
      remainingLines: [],
      generateAllocationId: () => "exp-alloc-1",
    });
    expect(draft.payeePartyId).toBe("FRL-1");
    expect(draft.costClass).toBe("freelancer");
    expect((draft.lines as Record<string, unknown>[])[0]?.vatAccountCode).toBe("1331-VAT");
  });
});
