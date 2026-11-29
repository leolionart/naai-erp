"use client";

import type { FormEvent } from "react";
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
import {
  ACCOUNT_CODES,
  TAX_CODES,
  type CatalogCategory,
  type FinancialAccount,
  type FormRecordRow,
} from "./accounting-reference-options";
import { ComboboxInput, MoneyField, TextField } from "./monetary-and-party-fields";
import { partyName, readRecordField, relationId } from "./party-project-dimensions";

export function DocumentCounterpartyField({
  isPurchase,
  partyId,
  onPurchasePartyChange,
  onSalesPartyChange,
  documentParties,
}: {
  isPurchase: boolean;
  partyId: string;
  onPurchasePartyChange: (value: string) => void;
  onSalesPartyChange: (value: string) => void;
  documentParties: readonly FormRecordRow[];
}) {
  return (
    <Field>
      <FieldLabel>
        {isPurchase
          ? "Tên đối tác / Nhà cung cấp (Gõ để tìm gợi ý hoặc tự do nhập mới)"
          : "Khách hàng (Bắt buộc chọn từ danh sách)"}
      </FieldLabel>
      {isPurchase ? (
        <ComboboxInput
          label=""
          value={partyId}
          onChange={onPurchasePartyChange}
          options={documentParties}
          placeholder="Gõ tên để tìm gợi ý hoặc nhập mới..."
          required
        />
      ) : (
        <Select value={partyId} onValueChange={onSalesPartyChange}>
          <SelectTrigger aria-label="Khách hàng">
            <SelectValue>
              {(() => {
                const match = documentParties.find((p) => String(p.id) === partyId);
                if (!match) return partyId || "Chọn khách hàng";
                return partyName(match);
              })()}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {documentParties.map((p) => {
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
      )}
      {!isPurchase && documentParties.length === 0 ? (
        <FieldError>Chưa có khách hàng active trong danh mục đối tác.</FieldError>
      ) : null}
    </Field>
  );
}

export function PurchaseInvoiceFundingField({
  financialAccountId,
  onFinancialAccountIdChange,
  financialAccounts,
  currency,
}: {
  financialAccountId: string;
  onFinancialAccountIdChange: (value: string) => void;
  financialAccounts: readonly FinancialAccount[];
  currency: string;
}) {
  return (
    <Field>
      <FieldLabel>Nguồn thanh toán hóa đơn</FieldLabel>
      <Select value={financialAccountId} onValueChange={onFinancialAccountIdChange}>
        <SelectTrigger aria-label="Nguồn thanh toán hóa đơn">
          <SelectValue placeholder="Chọn tài khoản ngân hàng hoặc quỹ" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {financialAccounts
              .filter((account) => account.currency === currency)
              .map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.displayName ?? account.display_name ?? "Tài khoản thanh toán"} ·{" "}
                  {account.currency}
                </SelectItem>
              ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <p className="text-sm text-muted-foreground">
        Hóa đơn đầu vào thông thường được xem là đã thanh toán bằng tài khoản này khi post và không
        đi vào danh sách Phải trả freelance.
      </p>
    </Field>
  );
}

export function DocumentMetadataForm({
  busy,
  submitLabel,
  onSubmit,
  isPurchase,
  partyId,
  onPartyChange,
  documentParties,
  projectId,
  onProjectChange,
  availableProjects,
  category,
  onCategoryChange,
  activeCategories,
  categoryLoadError,
  metadataDescription,
  onMetadataDescriptionChange,
}: {
  busy: boolean;
  submitLabel: string;
  onSubmit: (event: FormEvent) => void;
  isPurchase: boolean;
  partyId: string;
  onPartyChange: (value: string) => void;
  documentParties: readonly FormRecordRow[];
  projectId: string;
  onProjectChange: (value: string) => void;
  availableProjects: readonly FormRecordRow[];
  category: string;
  onCategoryChange: (value: string) => void;
  activeCategories: readonly CatalogCategory[];
  categoryLoadError: string;
  metadataDescription: string;
  onMetadataDescriptionChange: (value: string) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <FieldSet className="grid gap-4 sm:grid-cols-2">
        <FieldLegend className="col-span-full font-semibold">Thông tin quản trị</FieldLegend>
        <ComboboxInput
          label={isPurchase ? "Nhà cung cấp" : "Khách hàng"}
          value={partyId}
          onChange={onPartyChange}
          options={documentParties}
          placeholder="Chọn đối tác…"
        />
        <Field>
          <FieldLabel>Dự án</FieldLabel>
          <Select
            value={projectId || "__none__"}
            onValueChange={(v) => onProjectChange(v === "__none__" ? "" : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Chưa phân bổ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Chưa phân bổ</SelectItem>
              {availableProjects.map((project) => (
                <SelectItem key={relationId(project, "id")} value={relationId(project, "id")}>
                  {String(readRecordField(project, "name", "code", "id") ?? "Dự án")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel>Danh mục</FieldLabel>
          <Select value={category} onValueChange={onCategoryChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Chưa phân loại</SelectItem>
              {activeCategories.map((cat) => (
                <SelectItem key={cat.code} value={cat.code}>
                  {cat.name}
                </SelectItem>
              ))}
              {!activeCategories.length ? (
                <SelectItem value="__none__" disabled>
                  {categoryLoadError ? "Không thể tải danh mục" : "Chưa có danh mục hoạt động"}
                </SelectItem>
              ) : null}
            </SelectContent>
          </Select>
        </Field>
        <Field className="col-span-full">
          <FieldLabel htmlFor="document-metadata-description">Diễn giải</FieldLabel>
          <Textarea
            id="document-metadata-description"
            value={metadataDescription}
            onChange={(e) => onMetadataDescriptionChange(e.target.value)}
          />
        </Field>
      </FieldSet>
      <p className="text-sm text-muted-foreground">
        Có thể sửa toàn bộ metadata quản trị; số tiền, VAT và bút toán vẫn được bảo toàn.
      </p>
      <Button type="submit" disabled={busy} className="self-end">
        {busy ? "Đang lưu…" : submitLabel}
      </Button>
    </form>
  );
}

export function DocumentAmountsFieldset({
  quantity,
  onQuantityChange,
  unitPriceMinor,
  onUnitPriceMinorChange,
  netMinor,
  onNetMinorChange,
  taxMinor,
  onTaxMinorChange,
  grossMinor,
  onGrossMinorChange,
  primaryAccountCode,
  onPrimaryAccountCodeChange,
  taxAccountCode,
  onTaxAccountCodeChange,
  taxCode,
  onTaxCodeChange,
}: {
  quantity: string;
  onQuantityChange: (value: string) => void;
  unitPriceMinor: string;
  onUnitPriceMinorChange: (value: string) => void;
  netMinor: string;
  onNetMinorChange: (value: string) => void;
  taxMinor: string;
  onTaxMinorChange: (value: string) => void;
  grossMinor: string;
  onGrossMinorChange: (value: string) => void;
  primaryAccountCode: string;
  onPrimaryAccountCodeChange: (value: string) => void;
  taxAccountCode: string;
  onTaxAccountCodeChange: (value: string) => void;
  taxCode: string;
  onTaxCodeChange: (value: string) => void;
}) {
  return (
    <FieldSet className="grid gap-4 sm:grid-cols-2">
      <FieldLegend className="col-span-full font-semibold">Chi tiết hóa đơn & Tiền tệ</FieldLegend>
      <TextField label="Số lượng" value={quantity} onChange={onQuantityChange} required />
      <MoneyField
        label="Đơn giá (VNĐ)"
        value={unitPriceMinor}
        onChange={onUnitPriceMinorChange}
        required
      />
      <MoneyField
        label="Tiền chưa thuế (VNĐ)"
        value={netMinor}
        onChange={onNetMinorChange}
        required
      />
      <MoneyField label="Tiền thuế (VNĐ)" value={taxMinor} onChange={onTaxMinorChange} required />
      <MoneyField
        label="Tổng cộng gồm thuế (VNĐ)"
        value={grossMinor}
        onChange={onGrossMinorChange}
        required
      />
      <Field>
        <FieldLabel>Tài khoản doanh thu / chi phí</FieldLabel>
        <Select value={primaryAccountCode} onValueChange={onPrimaryAccountCodeChange}>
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
      <Field>
        <FieldLabel>Tài khoản thuế</FieldLabel>
        <Select value={taxAccountCode} onValueChange={onTaxAccountCodeChange}>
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
      <Field>
        <FieldLabel>Mã thuế</FieldLabel>
        <Select value={taxCode} onValueChange={onTaxCodeChange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {TAX_CODES.map((t) => (
                <SelectItem key={t.code} value={t.code}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </FieldSet>
  );
}
