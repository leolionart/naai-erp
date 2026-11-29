"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CURRENCIES, type FormRecordRow } from "./accounting-reference-options";
import { ExpenseAccountingFieldset, ExpenseMetadataForm } from "./expense-form-sections";
import { ComboboxInput, RelationshipFields, TextField } from "./monetary-and-party-fields";
import { partyName, readRecordField, relationshipDimensions } from "./party-project-dimensions";
import {
  buildExpenseDraftPayload,
  buildExpenseMetadataPayload,
  isExpenseSubmitDisabled,
  resolveAllocationAmountError,
  resolveExpensePostingAccountCode,
} from "./record-form-payloads";
import {
  useActiveCatalogCategories,
  useActiveExpenseCategoryPolicies,
} from "./use-accounting-form-catalogs";

export function ExpenseForm({
  busy,
  onSubmit,
  initial,
  parties = [],
  payees = parties,
  employees = [],
  freelancers = [],
  projects = [],
  submitLabel = "Lưu chi phí nháp",
  metadataOnly = false,
}: {
  busy: boolean;
  onSubmit: (body: FormRecordRow) => void;
  initial?: FormRecordRow;
  parties?: readonly FormRecordRow[];
  payees?: readonly FormRecordRow[];
  employees?: readonly FormRecordRow[];
  freelancers?: readonly FormRecordRow[];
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

  const [expenseClass, setExpenseClass] = useState(
    String(readRecordField(initial, "expenseClass", "expense_class") ?? "non_documented"),
  );
  const [category, setCategory] = useState(
    String(readRecordField(initial, "category") ?? initialDims.category ?? ""),
  );

  const { catalogCategories, categoryLoadError } = useActiveCatalogCategories("expense", "expense");
  const categoryPolicies = useActiveExpenseCategoryPolicies({ category, initial });

  const [payeePartyId, setPayeePartyId] = useState(
    String(readRecordField(initial, "payeePartyId", "payee_party_id") ?? ""),
  );
  const [employeePartyId, setEmployeePartyId] = useState(
    String(readRecordField(initial, "employeePartyId", "employee_party_id") ?? ""),
  );
  const [projectId, setProjectId] = useState(String(initialDims.projectId ?? ""));
  const [costClass, setCostClass] = useState(
    String(readRecordField(initial, "costClass", "cost_class") ?? "standard"),
  );
  const [freelancerPartyId, setFreelancerPartyId] = useState(
    String(readRecordField(initial, "freelancerPartyId", "freelancer_party_id") ?? ""),
  );
  const [dueDate, setDueDate] = useState(
    String(readRecordField(initial, "dueDate", "due_date") ?? ""),
  );
  const initialNetMinor = String(readRecordField(initialLine, "netMinor", "net_minor") ?? "");
  const [expenseDate, setExpenseDate] = useState(
    String(
      readRecordField(initial, "expenseDate", "expense_date") ??
        new Date().toISOString().slice(0, 10),
    ),
  );
  const [businessPurpose, setBusinessPurpose] = useState(
    String(readRecordField(initial, "businessPurpose", "business_purpose") ?? "Chi phí kinh doanh"),
  );
  const [currency, setCurrency] = useState(String(readRecordField(initial, "currency") ?? "VND"));

  const [netMinor, setNetMinor] = useState(
    String(
      readRecordField(initial, "netMinor", "net_minor") ??
        readRecordField(initialLine, "netMinor", "net_minor") ??
        "0",
    ),
  );
  const [vatMinor, setVatMinor] = useState(
    String(
      readRecordField(initial, "vatMinor", "vat_minor") ??
        readRecordField(initialLine, "vatMinor", "vat_minor") ??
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
  const [counterAccountCode, setCounterAccountCode] = useState(
    String(readRecordField(initial, "counterAccountCode", "counter_account_code") ?? "3388-OWNER"),
  );
  const allocationAmountError = resolveAllocationAmountError(
    existingAllocations.length,
    initialNetMinor,
    netMinor,
    "Chi phí",
  );
  const [postingAccountCode, setPostingAccountCode] = useState(
    String(
      readRecordField(initialLine, "postingAccountCode", "posting_account_code") ?? "642-OPEX",
    ),
  );
  const derivedPostingAccountCode = resolveExpensePostingAccountCode({
    initial,
    postingAccountCode,
    category,
    catalogCategories,
  });

  function handleCategoryChange(catCode: string) {
    setCategory(catCode);
    const item = catalogCategories.find((c) => c.code === catCode);
    if (item && !initial) {
      if (item.defaultAccountCode) setPostingAccountCode(item.defaultAccountCode);
      if (catCode === "SALARY") setExpenseClass("payroll_personnel");
      else if (catCode === "TAX") setExpenseClass("tax_payment");
      else if (catCode === "OWNER_DRAWING") setExpenseClass("owner_personal");
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (metadataOnly) {
      onSubmit(
        buildExpenseMetadataPayload({
          category,
          payeePartyId,
          payees,
          businessPurpose,
        }),
      );
      return;
    }
    if (allocationAmountError) return;
    onSubmit(
      buildExpenseDraftPayload({
        expenseClass,
        costClass,
        freelancerPartyId,
        dueDate,
        projectId,
        category,
        payeePartyId,
        payees,
        employeePartyId,
        expenseDate,
        businessPurpose,
        currency,
        netMinor,
        vatMinor,
        grossMinor,
        counterAccountCode,
        derivedPostingAccountCode,
        initialLine,
        initialDims,
        existingAllocations,
        remainingLines,
      }),
    );
  }

  if (metadataOnly) {
    return (
      <ExpenseMetadataForm
        busy={busy}
        submitLabel={submitLabel}
        onSubmit={submit}
        category={category}
        onCategoryChange={handleCategoryChange}
        catalogCategories={catalogCategories}
        categoryLoadError={categoryLoadError}
        payeePartyId={payeePartyId}
        onPayeePartyIdChange={setPayeePartyId}
        payees={payees}
        businessPurpose={businessPurpose}
        onBusinessPurposeChange={setBusinessPurpose}
      />
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FieldSet className="grid gap-4 sm:grid-cols-2">
        <FieldLegend className="col-span-full font-semibold">Thông tin chi phí</FieldLegend>
        <Field>
          <FieldLabel>Phân loại chi phí</FieldLabel>
          <Select value={expenseClass} onValueChange={setExpenseClass}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="invoice_backed">Chi phí có hóa đơn</SelectItem>
                <SelectItem value="receipt_backed">Chi phí có biên nhận</SelectItem>
                <SelectItem value="contract_backed">Chi phí theo hợp đồng</SelectItem>
                <SelectItem value="payroll_personnel">Lương / thưởng nhân sự</SelectItem>
                <SelectItem value="tax_payment">Thuế và phí nhà nước</SelectItem>
                <SelectItem value="non_documented">Chi phí không hóa đơn</SelectItem>
                <SelectItem value="employee_reimbursement">Hoàn ứng nhân viên</SelectItem>
                <SelectItem value="owner_personal">Chi tiêu cá nhân chủ sở hữu</SelectItem>
                <SelectItem value="petty_cash">Tiền mặt / Tạm ứng nhỏ</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel>Loại chi phí dự án</FieldLabel>
          <Select value={costClass} onValueChange={setCostClass}>
            <SelectTrigger aria-label="Loại chi phí dự án">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="standard">Chi phí thông thường</SelectItem>
                <SelectItem value="freelancer">Chi phí freelance thực tế</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">
            Ngân sách freelance trong dự án chỉ là dự kiến. Chỉ lựa chọn này mới ghi nhận chi phí
            thực tế và phát sinh khoản phải trả khi được post.
          </p>
        </Field>
        <RelationshipFields
          projects={projects}
          projectId={projectId}
          onProjectChange={setProjectId}
          projectRequired={costClass === "freelancer"}
        />
        <Field>
          <FieldLabel>Danh mục nghiệp vụ / Dịch vụ</FieldLabel>
          <Select value={category} onValueChange={handleCategoryChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {catalogCategories.map((cat) => (
                  <SelectItem key={cat.code} value={cat.code}>
                    {cat.name}
                  </SelectItem>
                ))}
                {!catalogCategories.length ? (
                  <SelectItem value="__none__" disabled>
                    {categoryLoadError ? "Không thể tải danh mục" : "Chưa có danh mục hoạt động"}
                  </SelectItem>
                ) : null}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        {costClass === "freelancer" ? (
          <>
            <Field>
              <FieldLabel>Freelancer</FieldLabel>
              <Select value={freelancerPartyId} onValueChange={setFreelancerPartyId}>
                <SelectTrigger aria-label="Freelancer">
                  <SelectValue placeholder="Chọn freelancer đã hoàn thành công việc" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {freelancers.map((freelancer) => (
                      <SelectItem key={String(freelancer.id)} value={String(freelancer.id)}>
                        {partyName(freelancer)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {freelancers.length === 0 ? (
                <FieldError>Chưa có đối tác mang vai trò freelancer.</FieldError>
              ) : null}
            </Field>
            <TextField
              label="Hạn thanh toán freelancer"
              type="date"
              value={dueDate}
              onChange={setDueDate}
              required
            />
          </>
        ) : (
          <ComboboxInput
            label="Đối tác thụ hưởng"
            value={payeePartyId}
            onChange={setPayeePartyId}
            options={payees}
            placeholder="Gõ tên nhà cung cấp hoặc đối tác..."
            error={
              payees.length === 0
                ? "Chưa có nhà cung cấp active trong danh mục đối tác."
                : undefined
            }
          />
        )}
        <Field>
          <FieldLabel>Nhân viên thực hiện</FieldLabel>
          {employees.length > 0 ? (
            <Select
              value={employeePartyId || "__none__"}
              onValueChange={(selected) =>
                setEmployeePartyId(selected === "__none__" ? "" : selected)
              }
            >
              <SelectTrigger aria-label="Nhân viên thực hiện">
                <SelectValue>
                  {(() => {
                    const match = employees.find((p) => String(p.id) === employeePartyId);
                    if (!match) return employeePartyId || "-- Không chọn --";
                    return partyName(match);
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="__none__">-- Không chọn --</SelectItem>
                  {employees.map((p) => {
                    const nameStr = partyName(p);
                    return (
                      <SelectItem key={String(p.id)} value={String(p.id)}>
                        {nameStr}
                      </SelectItem>
                    );
                  })}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : (
            <Input value="Chưa có nhân viên trong danh mục nhân sự" disabled />
          )}
        </Field>
        <TextField
          label="Ngày chi phí"
          type="date"
          value={expenseDate}
          onChange={setExpenseDate}
          required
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
        <Field className="col-span-full">
          <FieldLabel htmlFor="exp-purpose">Mục đích chi / Diễn giải</FieldLabel>
          <Textarea
            id="exp-purpose"
            value={businessPurpose}
            onChange={(e) => setBusinessPurpose(e.target.value)}
            required
          />
        </Field>
      </FieldSet>

      <ExpenseAccountingFieldset
        netMinor={netMinor}
        onNetMinorChange={setNetMinor}
        vatMinor={vatMinor}
        onVatMinorChange={setVatMinor}
        grossMinor={grossMinor}
        onGrossMinorChange={setGrossMinor}
        derivedPostingAccountCode={derivedPostingAccountCode}
        counterAccountCode={counterAccountCode}
        onCounterAccountCodeChange={setCounterAccountCode}
        category={category}
        categoryPolicies={categoryPolicies}
      />

      {allocationAmountError ? <FieldError>{allocationAmountError}</FieldError> : null}
      <Button
        type="submit"
        disabled={isExpenseSubmitDisabled({
          busy,
          allocationAmountError,
          costClass,
          projectId,
          freelancerPartyId,
          dueDate,
        })}
        className="self-end"
      >
        {busy ? "Đang lưu…" : submitLabel}
      </Button>
    </form>
  );
}
