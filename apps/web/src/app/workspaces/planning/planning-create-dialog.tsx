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
import { todayIsoDate, type PlanningKind } from "./planning-helpers";
import { SelectField } from "./planning-shared";

export function PlanningCreateDialog({
  kind,
  open,
  onOpenChange,
  onSubmit,
}: Readonly<{
  kind: PlanningKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>
              {kind === "targets" ? "Tạo target version" : "Tạo forecast version"}
            </DialogTitle>
            <DialogDescription>
              Form ngắn tạo draft; publish được thực hiện tại trang chi tiết.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="grid py-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="plan-version">Lần lập</FieldLabel>
              <Input
                id="plan-version"
                name="versionNumber"
                type="number"
                min="1"
                defaultValue="1"
                required
              />
            </Field>
            {kind === "targets" ? (
              <>
                <SelectField
                  name="periodKind"
                  label="Period kind"
                  values={["month", "quarter", "year"]}
                />
                <Field>
                  <FieldLabel htmlFor="plan-amount">Target amount (minor)</FieldLabel>
                  <Input id="plan-amount" name="amountMinor" inputMode="numeric" required />
                </Field>
              </>
            ) : (
              <>
                <SelectField
                  name="scenario"
                  label="Scenario"
                  values={["base", "best", "worst", "custom"]}
                />
                <Field>
                  <FieldLabel htmlFor="plan-custom">Custom scenario name</FieldLabel>
                  <Input id="plan-custom" name="customScenarioName" />
                </Field>
                <SelectField
                  name="snapshotKind"
                  label="Snapshot kind"
                  values={["working", "month_end"]}
                />
                <Field>
                  <FieldLabel htmlFor="plan-asof">As-of date</FieldLabel>
                  <Input
                    id="plan-asof"
                    name="asOfDate"
                    type="date"
                    defaultValue={todayIsoDate()}
                    required
                  />
                </Field>
              </>
            )}
            <Field>
              <FieldLabel htmlFor="plan-start">Starts on</FieldLabel>
              <Input id="plan-start" name="startsOn" type="date" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="plan-end">Ends on</FieldLabel>
              <Input id="plan-end" name="endsOn" type="date" required />
            </Field>
            <SelectField
              name="actualBasis"
              label="Cách tính số thực tế"
              values={["recognized", "invoiced", "collected"]}
            />
            <Field>
              <FieldLabel htmlFor="plan-currency">Loại tiền</FieldLabel>
              <Input id="plan-currency" name="currency" defaultValue="VND" required />
            </Field>
            <details className="col-span-full rounded-lg border bg-muted/20 px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium">Tuỳ chọn nâng cao</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="plan-team">Nhóm phụ trách</FieldLabel>
                  <Input id="plan-team" name="teamId" placeholder="Không bắt buộc" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="plan-service">Mã dịch vụ</FieldLabel>
                  <Input id="plan-service" name="serviceLineCode" placeholder="Không bắt buộc" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="plan-owner">Người phụ trách</FieldLabel>
                  <Input id="plan-owner" name="ownerId" placeholder="Không bắt buộc" />
                </Field>
              </div>
            </details>
            <Field>
              <FieldLabel htmlFor="plan-reason">Ghi chú</FieldLabel>
              <Input id="plan-reason" name="reason" placeholder="Ví dụ: kế hoạch quý 3" required />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="submit">Lưu draft</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
