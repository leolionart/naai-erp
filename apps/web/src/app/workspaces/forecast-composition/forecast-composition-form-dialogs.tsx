"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ForecastComponent } from "@/lib/api";
import { SelectField } from "./forecast-composition-filter-popover";
import { SECTION_LABELS } from "./forecast-composition-queries";

export function CreateForecastComponentDialog({
  open,
  onOpenChange,
  onSubmit,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Thêm forecast component</DialogTitle>
            <DialogDescription>
              Nguồn thương mại phải có identity để ngăn ghi nhận trùng.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="grid py-4 sm:grid-cols-2">
            <SelectField name="section" label="Section" values={Object.keys(SECTION_LABELS)} />
            <Field>
              <FieldLabel htmlFor="component-kind">Kind</FieldLabel>
              <Input id="component-kind" name="kind" placeholder="committed_milestone" required />
            </Field>
            <SelectField name="direction" label="Direction" values={["increase", "decrease"]} />
            <Field>
              <FieldLabel htmlFor="component-date">Scheduled on</FieldLabel>
              <Input id="component-date" name="scheduledOn" type="date" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="component-amount">Số tiền (đơn vị nhỏ nhất)</FieldLabel>
              <Input id="component-amount" name="amountMinor" inputMode="numeric" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="component-probability">Probability (bps)</FieldLabel>
              <Input
                id="component-probability"
                name="probabilityBps"
                type="number"
                min="0"
                max="10000"
                defaultValue="10000"
                required
              />
            </Field>
            <details className="sm:col-span-2 rounded-md border px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium">Tuỳ chọn nâng cao</summary>
              <div className="grid gap-4 pt-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="component-source-type">Loại nguồn</FieldLabel>
                  <Input id="component-source-type" name="sourceType" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="component-source-id">Mã nguồn</FieldLabel>
                  <Input id="component-source-id" name="sourceId" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="component-root-type">Loại hồ sơ gốc</FieldLabel>
                  <Input id="component-root-type" name="commercialRootType" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="component-root-id">Mã hồ sơ gốc</FieldLabel>
                  <Input id="component-root-id" name="commercialRootId" />
                </Field>
              </div>
            </details>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="component-note">Note</FieldLabel>
              <Input id="component-note" name="note" />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="component-reason">Ghi chú</FieldLabel>
              <Input id="component-reason" name="reason" required />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="submit">Lưu component</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditForecastComponentDialog({
  editing,
  onClose,
  onSubmit,
}: Readonly<{
  editing?: ForecastComponent;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  return (
    <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {editing ? (
          <form key={editing.id} onSubmit={onSubmit}>
            <DialogHeader>
              <DialogTitle>Sửa cấu phần dự báo</DialogTitle>
              <DialogDescription>
                Cập nhật lịch, giá trị và xác suất; source identity được giữ nguyên.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              <Field>
                <FieldLabel htmlFor="edit-component-date">Scheduled on</FieldLabel>
                <Input
                  id="edit-component-date"
                  name="scheduledOn"
                  type="date"
                  defaultValue={editing.scheduledOn}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-component-amount">Số tiền (đơn vị nhỏ nhất)</FieldLabel>
                <Input
                  id="edit-component-amount"
                  name="amountMinor"
                  inputMode="numeric"
                  defaultValue={editing.amountMinor}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-component-probability">Probability (bps)</FieldLabel>
                <Input
                  id="edit-component-probability"
                  name="probabilityBps"
                  type="number"
                  min="0"
                  max="10000"
                  defaultValue={editing.probabilityBps}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-component-note">Note</FieldLabel>
                <Input id="edit-component-note" name="note" defaultValue={editing.note ?? ""} />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-component-reason">Ghi chú</FieldLabel>
                <Input id="edit-component-reason" name="reason" required />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button type="submit">Lưu thay đổi</Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
