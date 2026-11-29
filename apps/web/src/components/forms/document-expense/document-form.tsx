"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { recordCategory } from "@/lib/records/category";
import { ACCOUNT_CODES, CURRENCIES, type FormRecordRow } from "./accounting-reference-options";
import {
  DocumentAmountsFieldset,
  DocumentCounterpartyField,
  DocumentMetadataForm,
  PurchaseInvoiceFundingField,
} from "./document-form-sections";
import { RelationshipFields, TextField } from "./monetary-and-party-fields";
import { readRecordField, relationId, relationshipDimensions } from "./party-project-dimensions";
import {
  buildDocumentDraftPayload,
  buildDocumentMetadataPayload,
  isDocumentSubmitDisabled,
  resolveAllocationAmountError,
  resolveDocumentDueDateError,
} from "./record-form-payloads";
import {
  useActiveCatalogCategories,
  usePurchaseFinancialAccounts,
} from "./use-accounting-form-catalogs";

export function DocumentForm({
  busy,
  onSubmit,
  initial,
  parties = [],
  purchaseParties = parties,
  projects = [],
  submitLabel = "Lưu hóa đơn nháp",
  metadataOnly = false,
}: {
  busy: boolean;
  onSubmit: (body: FormRecordRow) => void;
  initial?: FormRecordRow;
  parties?: readonly FormRecordRow[];
  purchaseParties?: readonly FormRecordRow[];
  projects?: readonly FormRecordRow[];
  submitLabel?: string;
  metadataOnly?: boolean;
}) {
  const initialLine = Array.isArray(initial?.lines)
    ? (initial.lines[0] as FormRecordRow | undefined)
    : undefined;
  const remainingLines = Array.isArray(initial?.lines)
    ? (initial.lines.slice(1) as FormRecordRow[])
    : [];
  const { dimensions: initialDims } = relationshipDimensions(initialLine);
  const existingAllocations = Array.isArray(initialLine?.allocations)
    ? (initialLine.allocations as FormRecordRow[])
    : [];

  const [type, setType] = useState(String(readRecordField(initial, "type") ?? "sales_invoice"));
  const [documentNumber, setDocumentNumber] = useState(
    String(readRecordField(initial, "documentNumber", "document_number") ?? ""),
  );
  const [series, setSeries] = useState(String(readRecordField(initial, "series") ?? ""));
  const [fiscalYear, setFiscalYear] = useState(
    String(readRecordField(initial, "fiscalYear", "fiscal_year") ?? new Date().getFullYear()),
  );
  const [partyId, setPartyId] = useState(
    String(readRecordField(initial, "partyId", "party_id") ?? parties[0]?.id ?? ""),
  );
  const [projectId, setProjectId] = useState(String(initialDims.projectId ?? ""));
  const [documentDate, setDocumentDate] = useState(
    String(
      readRecordField(initial, "documentDate", "document_date") ??
        new Date().toISOString().slice(0, 10),
    ),
  );
  const [dueDate, setDueDate] = useState(
    String(readRecordField(initial, "dueDate", "due_date") ?? ""),
  );
  const dueDateError = resolveDocumentDueDateError(documentDate, dueDate);
  const [currency, setCurrency] = useState(String(readRecordField(initial, "currency") ?? "VND"));
  const initialFunding = readRecordField(initial, "fundingSource", "funding_source") as
    FormRecordRow | undefined;
  const isPurchase = type === "purchase_invoice";
  const documentParties = isPurchase ? purchaseParties : parties;
  const availableProjects = projects;
  const [category, setCategory] = useState(initial ? recordCategory(initial) : "");
  const { catalogCategories: activeCategories, categoryLoadError } = useActiveCatalogCategories(
    isPurchase ? "expense" : "revenue",
  );
  const { financialAccounts, financialAccountId, setFinancialAccountId } =
    usePurchaseFinancialAccounts({
      isPurchase,
      currency,
      initialFinancialAccountId: String(
        readRecordField(initialFunding, "financialAccountId", "financial_account_id") ?? "",
      ),
    });

  const [controlAccountCode, setControlAccountCode] = useState(
    String(readRecordField(initial, "controlAccountCode", "control_account_code") ?? "131"),
  );
  const [reason, setReason] = useState(String(readRecordField(initial, "reason") ?? ""));
  const initialNetMinor = String(readRecordField(initialLine, "netMinor", "net_minor") ?? "");
  const [lineDescription] = useState(
    String(readRecordField(initialLine, "description") ?? "Chi tiết hóa đơn"),
  );
  const [quantity, setQuantity] = useState(String(readRecordField(initialLine, "quantity") ?? "1"));
  const [unitPriceMinor, setUnitPriceMinor] = useState(
    String(readRecordField(initialLine, "unitPriceMinor", "unit_price_minor") ?? "0"),
  );
  const [netMinor, setNetMinor] = useState(
    String(
      readRecordField(initial, "netMinor", "net_minor") ??
        readRecordField(initialLine, "netMinor", "net_minor") ??
        "0",
    ),
  );
  const [taxMinor, setTaxMinor] = useState(
    String(
      readRecordField(initial, "taxMinor", "tax_minor") ??
        readRecordField(initialLine, "taxMinor", "tax_minor") ??
        "0",
    ),
  );
  const [grossMinor, setGrossMinor] = useState(
    String(
      readRecordField(initial, "grossMinor", "gross_minor") ??
        readRecordField(initialLine, "grossMinor", "gross_minor") ??
        "0",
    ),
  );
  const allocationAmountError = resolveAllocationAmountError(
    existingAllocations.length,
    initialNetMinor,
    netMinor,
    "Hóa đơn",
  );
  const [primaryAccountCode, setPrimaryAccountCode] = useState(
    String(
      readRecordField(initialLine, "primaryAccountCode", "primary_account_code") ??
        (isPurchase ? "642" : "511"),
    ),
  );
  const [taxAccountCode, setTaxAccountCode] = useState(
    String(
      readRecordField(initialLine, "taxAccountCode", "tax_account_code") ??
        (isPurchase ? "1331" : "3331"),
    ),
  );
  const [taxCode, setTaxCode] = useState(
    String(readRecordField(initialLine, "taxCode", "tax_code") ?? "VAT10"),
  );
  const [metadataDescription, setMetadataDescription] = useState(
    String(readRecordField(initialLine, "description") ?? readRecordField(initial, "reason") ?? ""),
  );

  function handleTypeChange(newType: string) {
    setType(newType);
    if (!initial) {
      if (newType === "purchase_invoice") {
        setCategory("");
        setPrimaryAccountCode("6428");
        setTaxAccountCode("1331");
        setControlAccountCode("331");
      } else {
        setCategory("");
        setPrimaryAccountCode("5113");
        setTaxAccountCode("3331");
        setControlAccountCode("131");
      }
    }
  }

  function handlePartyChange(value: string) {
    setPartyId(value);
    if (!isPurchase) {
      const projectStillMatches = projects.some(
        (project) =>
          relationId(project, "id") === projectId &&
          relationId(project, "clientPartyId", "client_party_id") === value,
      );
      if (!projectStillMatches) {
        setProjectId("");
      }
    }
  }

  function handleProjectChange(value: string) {
    setProjectId(value);
    if (!isPurchase && value) {
      const project = projects.find((candidate) => relationId(candidate, "id") === value);
      const projectCustomerId = project
        ? relationId(project, "clientPartyId", "client_party_id")
        : "";
      if (projectCustomerId) setPartyId(projectCustomerId);
    }
  }

  function handleCategoryChange(catCode: string) {
    setCategory(catCode);
    const item = activeCategories.find((c) => c.code === catCode);
    if (item && !initial) {
      if (item.defaultAccountCode) setPrimaryAccountCode(item.defaultAccountCode);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (dueDateError || allocationAmountError) return;
    if (metadataOnly) {
      onSubmit(
        buildDocumentMetadataPayload({
          partyId,
          projectId,
          category,
          reason,
          metadataDescription,
        }),
      );
      return;
    }
    onSubmit(
      buildDocumentDraftPayload({
        type,
        documentNumber,
        series,
        fiscalYear,
        partyId,
        projectId,
        documentDate,
        dueDate,
        currency,
        netMinor,
        taxMinor,
        grossMinor,
        controlAccountCode,
        isPurchase,
        financialAccountId,
        reason,
        category,
        lineDescription,
        quantity,
        unitPriceMinor,
        primaryAccountCode,
        taxAccountCode,
        taxCode,
        initialLine,
        initialDims,
        existingAllocations,
        remainingLines,
      }),
    );
  }

  if (metadataOnly) {
    return (
      <DocumentMetadataForm
        busy={busy}
        submitLabel={submitLabel}
        onSubmit={submit}
        isPurchase={isPurchase}
        partyId={partyId}
        onPartyChange={setPartyId}
        documentParties={documentParties}
        projectId={projectId}
        onProjectChange={setProjectId}
        availableProjects={availableProjects}
        category={category}
        onCategoryChange={setCategory}
        activeCategories={activeCategories}
        categoryLoadError={categoryLoadError}
        metadataDescription={metadataDescription}
        onMetadataDescriptionChange={setMetadataDescription}
      />
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FieldSet className="grid gap-4 sm:grid-cols-2">
        <FieldLegend className="col-span-full font-semibold">Thông tin hóa đơn</FieldLegend>
        <Field>
          <FieldLabel>Loại hóa đơn</FieldLabel>
          <Select value={type} onValueChange={handleTypeChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="sales_invoice">Hóa đơn bán ra (Sales Invoice)</SelectItem>
                <SelectItem value="purchase_invoice">Hóa đơn mua vào (Purchase Invoice)</SelectItem>
                <SelectItem value="credit_note">Giảm trừ (Credit Note)</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel>Danh mục nghiệp vụ / Dịch vụ</FieldLabel>
          <Select value={category} onValueChange={handleCategoryChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {activeCategories.map((cat) => (
                  <SelectItem key={cat.code} value={cat.code}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <TextField
          label="Số hóa đơn"
          value={documentNumber}
          onChange={setDocumentNumber}
          required
        />
        <TextField label="Ký hiệu (Series)" value={series} onChange={setSeries} />
        <TextField
          label="Năm tài chính"
          type="number"
          value={fiscalYear}
          onChange={setFiscalYear}
          required
        />
        <DocumentCounterpartyField
          isPurchase={isPurchase}
          partyId={partyId}
          onPurchasePartyChange={setPartyId}
          onSalesPartyChange={handlePartyChange}
          documentParties={documentParties}
        />
        <RelationshipFields
          projects={availableProjects}
          projectId={projectId}
          onProjectChange={handleProjectChange}
          projectRequired={!isPurchase}
        />
        <TextField
          label="Ngày hóa đơn"
          type="date"
          value={documentDate}
          onChange={setDocumentDate}
          required
        />
        <TextField
          label="Hạn thanh toán"
          type="date"
          value={dueDate}
          onChange={setDueDate}
          error={dueDateError}
        />
        <Field>
          <FieldLabel>Loại tiền</FieldLabel>
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        {isPurchase ? (
          <PurchaseInvoiceFundingField
            financialAccountId={financialAccountId}
            onFinancialAccountIdChange={setFinancialAccountId}
            financialAccounts={financialAccounts}
            currency={currency}
          />
        ) : null}
        <Field>
          <FieldLabel>Tài khoản công nợ</FieldLabel>
          <Select value={controlAccountCode} onValueChange={setControlAccountCode}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {ACCOUNT_CODES.map((acc) => (
                  <SelectItem key={acc.code} value={acc.code}>
                    {acc.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field className="col-span-full">
          <FieldLabel htmlFor="doc-reason">Lý do / Ghi chú</FieldLabel>
          <Textarea id="doc-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </FieldSet>

      <DocumentAmountsFieldset
        quantity={quantity}
        onQuantityChange={setQuantity}
        unitPriceMinor={unitPriceMinor}
        onUnitPriceMinorChange={setUnitPriceMinor}
        netMinor={netMinor}
        onNetMinorChange={setNetMinor}
        taxMinor={taxMinor}
        onTaxMinorChange={setTaxMinor}
        grossMinor={grossMinor}
        onGrossMinorChange={setGrossMinor}
        primaryAccountCode={primaryAccountCode}
        onPrimaryAccountCodeChange={setPrimaryAccountCode}
        taxAccountCode={taxAccountCode}
        onTaxAccountCodeChange={setTaxAccountCode}
        taxCode={taxCode}
        onTaxCodeChange={setTaxCode}
      />

      {allocationAmountError ? <FieldError>{allocationAmountError}</FieldError> : null}

      <Button
        type="submit"
        disabled={isDocumentSubmitDisabled({
          busy,
          dueDateError,
          allocationAmountError,
          isPurchase,
          projectId,
          financialAccountId,
        })}
        className="self-end"
      >
        {busy ? "Đang lưu…" : submitLabel}
      </Button>
    </form>
  );
}
