"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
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
import {
  FUNDING_SOURCE_OPTIONS,
  getFundingSourceLabel,
  type CatalogCategory,
  type ExpenseCategoryPolicy,
  type FormRecordRow,
} from "./accounting-reference-options";
import { ComboboxInput, MoneyField } from "./monetary-and-party-fields";

export function ExpenseMetadataForm({
  busy,
  submitLabel,
  onSubmit,
  category,
  onCategoryChange,
  catalogCategories,
  categoryLoadError,
  payeePartyId,
  onPayeePartyIdChange,
  payees,
  businessPurpose,
  onBusinessPurposeChange,
}: {
  busy: boolean;
  submitLabel: string;
  onSubmit: (event: FormEvent) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  catalogCategories: readonly CatalogCategory[];
  categoryLoadError: string;
  payeePartyId: string;
  onPayeePartyIdChange: (value: string) => void;
  payees: readonly FormRecordRow[];
  businessPurpose: string;
  onBusinessPurposeChange: (value: string) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <FieldSet className="grid gap-4 sm:grid-cols-2">
        <FieldLegend className="col-span-full font-semibold">Thông tin quản trị</FieldLegend>
        <Field>
          <FieldLabel>Danh mục nghiệp vụ / Dịch vụ</FieldLabel>
          <Select value={category} onValueChange={onCategoryChange}>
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
        <ComboboxInput
          label="Đối tác thụ hưởng"
          value={payeePartyId}
          onChange={onPayeePartyIdChange}
          options={payees}
          placeholder="Gõ tên nhà cung cấp hoặc đối tác..."
          error={
            payees.length === 0 ? "Chưa có nhà cung cấp active trong danh mục đối tác." : undefined
          }
        />
        <Field className="col-span-full">
          <FieldLabel htmlFor="exp-purpose-metadata">Mục đích chi / Diễn giải</FieldLabel>
          <Textarea
            id="exp-purpose-metadata"
            value={businessPurpose}
            onChange={(event) => onBusinessPurposeChange(event.target.value)}
            required
          />
        </Field>
      </FieldSet>
      <p className="text-sm text-muted-foreground">
        Các trường quản trị này có thể cập nhật mà không thay đổi số tiền, VAT, nguồn thanh toán
        hoặc bút toán đã ghi sổ.
      </p>
      <Button type="submit" disabled={busy} className="self-end">
        {busy ? "Đang lưu…" : submitLabel}
      </Button>
    </form>
  );
}

export function ExpenseAccountingFieldset({
  netMinor,
  onNetMinorChange,
  vatMinor,
  onVatMinorChange,
  grossMinor,
  onGrossMinorChange,
  derivedPostingAccountCode,
  counterAccountCode,
  onCounterAccountCodeChange,
  category,
  categoryPolicies,
}: {
  netMinor: string;
  onNetMinorChange: (value: string) => void;
  vatMinor: string;
  onVatMinorChange: (value: string) => void;
  grossMinor: string;
  onGrossMinorChange: (value: string) => void;
  derivedPostingAccountCode: string;
  counterAccountCode: string;
  onCounterAccountCodeChange: (value: string) => void;
  category: string;
  categoryPolicies: readonly ExpenseCategoryPolicy[];
}) {
  return (
    <FieldSet className="grid gap-4 sm:grid-cols-2">
      <FieldLegend className="col-span-full font-semibold">Giá trị & Hạch toán</FieldLegend>
      <MoneyField
        label="Tiền gốc chưa VAT (VNĐ)"
        value={netMinor}
        onChange={onNetMinorChange}
        required
      />
      <MoneyField label="Tiền VAT (VNĐ)" value={vatMinor} onChange={onVatMinorChange} required />
      <MoneyField
        label="Tổng chi phí (VNĐ)"
        value={grossMinor}
        onChange={onGrossMinorChange}
        required
      />
      <Field>
        <FieldLabel>Tài khoản chi phí (tự động theo danh mục)</FieldLabel>
        <Input value={derivedPostingAccountCode} readOnly disabled aria-label="Tài khoản chi phí" />
        <p className="text-sm text-muted-foreground">
          Tài khoản được suy ra từ danh mục nghiệp vụ; không cần chọn thủ công.
        </p>
      </Field>
      <Field>
        <FieldLabel>Ai đã chi tiền?</FieldLabel>
        <Select value={counterAccountCode} onValueChange={onCounterAccountCodeChange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {FUNDING_SOURCE_OPTIONS.map((acc) => (
                <SelectItem key={acc.code} value={acc.code}>
                  {acc.name}
                </SelectItem>
              ))}
              {!FUNDING_SOURCE_OPTIONS.some((item) => item.code === counterAccountCode) ? (
                <SelectItem value={counterAccountCode}>
                  {getFundingSourceLabel(counterAccountCode)}
                </SelectItem>
              ) : null}
            </SelectGroup>
          </SelectContent>
        </Select>
        {categoryPolicies.find((item) => item.code === category) ? (
          <p className="text-sm text-muted-foreground">
            Chính sách danh mục:{" "}
            {categoryPolicies.find((item) => item.code === category)?.fundingTreatment}. Có thể chọn
            lại cho giao dịch này.
          </p>
        ) : null}
      </Field>
    </FieldSet>
  );
}
