"use client";

import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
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
import type { createApiClient } from "@/lib/api";
import {
  type DirectoryKind,
  type DirectoryRow,
  PROJECT_STATES,
  digitsOnly,
  formatInteger,
  masterDataKey,
  rowValue,
} from "./directory-presentation";

export function DirectoryEditor({
  kind,
  open,
  onOpenChange,
  client,
  initial,
  onSaved,
}: Readonly<{
  kind: DirectoryKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: ReturnType<typeof createApiClient>;
  initial?: DirectoryRow;
  onSaved: () => void | Promise<void>;
}>) {
  const customer = kind === "customers";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(form: FormData) {
    setBusy(true);
    setError("");
    const id = String(form.get("id") ?? "").trim();
    const data = customer
      ? {
          ...(initial ? {} : { id }),
          display_name: String(form.get("display_name") ?? "").trim(),
          normalized_tax_id: String(form.get("normalized_tax_id") ?? "").trim() || null,
          status: String(form.get("status") ?? "active"),
        }
      : {
          ...(initial
            ? {
                client_party_id: String(form.get("client_party_id") ?? "").trim(),
                owner_user_id: String(form.get("owner_user_id") ?? "").trim(),
              }
            : {
                id,
                code: String(form.get("code") ?? "").trim(),
                client_party_id: String(form.get("client_party_id") ?? "").trim(),
                owner_user_id: String(form.get("owner_user_id") ?? "").trim(),
                contract_type: String(form.get("contract_type") ?? "fixed_fee"),
                currency: String(form.get("currency") ?? "VND").trim(),
                starts_on: String(form.get("starts_on") ?? ""),
              }),
          name: String(form.get("name") ?? "").trim(),
          default_service_line_code:
            String(form.get("default_service_line_code") ?? "").trim() || null,
          budget_minor: digitsOnly(String(form.get("budget_minor") ?? "0")) || "0",
          ends_on: String(form.get("ends_on") ?? "").trim() || null,
          notes: String(form.get("notes") ?? "").trim() || null,
          state: String(form.get("state") ?? "planned"),
        };
    const resource = customer ? "parties" : "projects";
    try {
      await client.data(
        initial
          ? `master-data/${resource}/${masterDataKey(rowValue(initial, "id"))}`
          : `master-data/${resource}`,
        {
          method: initial ? "PATCH" : "POST",
          body: { data },
          ...(initial && rowValue(initial, "resource_version")
            ? { expectedVersion: rowValue(initial, "resource_version") }
            : {}),
        },
      );
      if (customer && !initial) {
        await client.data("master-data/party-roles", {
          method: "POST",
          body: { data: { party_id: id, role: "client" } },
        });
      }
      await onSaved();
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu dữ liệu.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90vh,48rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {initial ? "Chỉnh sửa" : "Tạo"} {customer ? "khách hàng" : "dự án"}
          </DialogTitle>
          <DialogDescription>
            Dữ liệu được ghi trực tiếp vào danh mục ERP và có audit phía server.
          </DialogDescription>
        </DialogHeader>
        <form action={(form) => void submit(form)}>
          <FieldGroup>
            {!initial ? <EditorField name="id" label="ID" required /> : null}
            {customer ? (
              <>
                <EditorField
                  name="display_name"
                  label="Tên khách hàng"
                  defaultValue={rowValue(initial ?? {}, "display_name")}
                  required
                />
                <EditorField
                  name="normalized_tax_id"
                  label="Mã số thuế"
                  defaultValue={rowValue(initial ?? {}, "normalized_tax_id")}
                />
                <EditorField
                  name="status"
                  label="Trạng thái"
                  defaultValue={rowValue(initial ?? {}, "status") || "active"}
                  required
                />
              </>
            ) : (
              <>
                <FieldSeparator>Thông tin vận hành</FieldSeparator>
                <ProjectStateField defaultValue={rowValue(initial ?? {}, "state") || "planned"} />
                <MoneyEditorField
                  name="budget_minor"
                  label="Ngân sách phê duyệt"
                  defaultValue={rowValue(initial ?? {}, "budget_minor") || "0"}
                  description="VND · Số tiền được lưu chính xác, dấu chấm chỉ dùng để dễ đọc."
                  required
                />
                {!initial ? (
                  <EditorField
                    name="starts_on"
                    label="Ngày bắt đầu"
                    type="date"
                    description="Ngày dự án chính thức bắt đầu triển khai."
                    required
                  />
                ) : null}
                <EditorField
                  name="ends_on"
                  label="Ngày kết thúc dự kiến"
                  type="date"
                  defaultValue={rowValue(initial ?? {}, "ends_on")}
                  description="Có thể cập nhật thường xuyên khi kế hoạch bàn giao thay đổi."
                />
                <EditorTextareaField
                  name="notes"
                  label="Tình trạng / Ghi chú điều hành"
                  defaultValue={
                    rowValue(initial ?? {}, "notes") || rowValue(initial ?? {}, "description")
                  }
                  placeholder="Tiến độ hiện tại, việc đang chờ, rủi ro hoặc hành động tiếp theo…"
                  description="Thông tin ngắn để theo dõi tình hình dự án trong công việc hằng ngày."
                />
                <FieldSeparator>Thông tin định danh</FieldSeparator>
                {!initial ? <EditorField name="code" label="Mã dự án" required /> : null}
                <EditorField
                  name="name"
                  label="Tên dự án"
                  defaultValue={rowValue(initial ?? {}, "name")}
                  required
                />
                <EditorField
                  name="client_party_id"
                  label="ID khách hàng"
                  defaultValue={rowValue(initial ?? {}, "client_party_id")}
                  required
                />
                <EditorField
                  name="owner_user_id"
                  label="ID người phụ trách"
                  defaultValue={rowValue(initial ?? {}, "owner_user_id")}
                  required
                />
                <EditorField
                  name="default_service_line_code"
                  label="Mã mảng dịch vụ"
                  defaultValue={rowValue(initial ?? {}, "default_service_line_code")}
                  placeholder="Ví dụ: SOFTWARE_DEV, WEB, CONSULTING"
                />
                {!initial ? (
                  <EditorField
                    name="contract_type"
                    label="Loại hợp đồng"
                    defaultValue="fixed_fee"
                    required
                  />
                ) : null}
                {!initial ? (
                  <EditorField name="currency" label="Tiền tệ" defaultValue="VND" required />
                ) : null}
              </>
            )}
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Đang lưu…" : "Lưu"}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditorField({
  name,
  label,
  description,
  ...props
}: React.ComponentProps<typeof Input> & { name: string; label: string; description?: string }) {
  return (
    <Field>
      <FieldLabel htmlFor={`directory-${name}`}>{label}</FieldLabel>
      <Input id={`directory-${name}`} name={name} {...props} />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}

function ProjectStateField({ defaultValue }: Readonly<{ defaultValue: string }>) {
  return (
    <Field>
      <FieldLabel>Trạng thái dự án</FieldLabel>
      <Select name="state" defaultValue={defaultValue}>
        <SelectTrigger aria-label="Trạng thái dự án">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {PROJECT_STATES.map((state) => (
              <SelectItem key={state.value} value={state.value}>
                {state.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <FieldDescription>Cập nhật theo tình hình vận hành hiện tại của dự án.</FieldDescription>
    </Field>
  );
}

function MoneyEditorField({
  name,
  label,
  defaultValue,
  description,
  required,
}: Readonly<{
  name: string;
  label: string;
  defaultValue: string;
  description?: string;
  required?: boolean;
}>) {
  const [rawValue, setRawValue] = useState(() => digitsOnly(defaultValue));
  return (
    <Field>
      <FieldLabel htmlFor={`directory-${name}-display`}>{label}</FieldLabel>
      <Input
        id={`directory-${name}-display`}
        inputMode="numeric"
        value={formatInteger(rawValue)}
        onChange={(event) => setRawValue(digitsOnly(event.target.value))}
        required={required}
      />
      <input type="hidden" name={name} value={rawValue || "0"} />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}

function EditorTextareaField({
  name,
  label,
  description,
  ...props
}: React.ComponentProps<typeof Textarea> & {
  name: string;
  label: string;
  description?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={`directory-${name}`}>{label}</FieldLabel>
      <Textarea id={`directory-${name}`} name={name} rows={4} {...props} />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}
