"use client";

import { type FormEvent, useState } from "react";
import { rowText, type JsonRow } from "@/components/banking/reconciliation-components";
import { MoneyCell } from "@/components/financial/money-cell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import type { AdjustmentDraft, AllocationDraft, Candidate } from "./reconciliation-queries";

export function ReconciliationMatchFormCard({
  transaction,
  candidates,
  selectedIds,
  allocations,
  adjustments,
  readOnly,
  busy,
  onUpdateAllocation,
  onAdjustmentsChange,
  onSubmit,
}: Readonly<{
  transaction?: JsonRow;
  candidates: readonly Candidate[];
  selectedIds: readonly string[];
  allocations: Readonly<Record<string, AllocationDraft>>;
  adjustments: AdjustmentDraft[];
  readOnly: boolean;
  busy: boolean;
  onUpdateAllocation: (candidateId: string, patch: Partial<AllocationDraft>) => void;
  onAdjustmentsChange: (next: AdjustmentDraft[]) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  return (
    <form onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Allocation, phí và FX</CardTitle>
          <CardDescription>
            Nhập exact minor-unit strings; API kiểm tra outstanding và cân bằng. Frontend không tự
            tính remaining.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <Field>
            <FieldLabel htmlFor="bank-base-amount">Bank base amount</FieldLabel>
            <Input
              id="bank-base-amount"
              name="baseAmountMinor"
              defaultValue={rowText(transaction, "amountMinor")}
              required
              readOnly={readOnly}
            />
          </Field>
          {candidates
            .filter((candidate) => selectedIds.includes(candidate.id))
            .map((candidate) => (
              <AllocationEditor
                key={`${candidate.id}-allocation`}
                candidate={candidate}
                value={allocations[candidate.id]!}
                disabled={readOnly}
                onChange={(patch) => onUpdateAllocation(candidate.id, patch)}
              />
            ))}
          <AdjustmentEditor
            adjustments={adjustments}
            onChange={onAdjustmentsChange}
            disabled={readOnly}
          />
          <FieldGroup className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Field>
              <FieldLabel htmlFor="match-exchange-rate">Exchange rate ID</FieldLabel>
              <Input id="match-exchange-rate" name="exchangeRateId" readOnly={readOnly} />
            </Field>
            <Field>
              <FieldLabel htmlFor="manual-override">Manual override</FieldLabel>
              <Select name="manualOverride" defaultValue="false" disabled={readOnly}>
                <SelectTrigger id="manual-override">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="false">Không</SelectItem>
                    <SelectItem value="true">Có — yêu cầu lý do</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="override-reason">Lý do override</FieldLabel>
              <Input id="override-reason" name="overrideReason" readOnly={readOnly} />
            </Field>
            <Field>
              <FieldLabel htmlFor="override-reference">Tham chiếu override</FieldLabel>
              <Input id="override-reference" name="overrideReference" readOnly={readOnly} />
            </Field>
          </FieldGroup>
          {!readOnly ? (
            <div>
              <Button type="submit" disabled={busy || !selectedIds.length}>
                {busy ? <Spinner /> : null}Match và tải readback
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </form>
  );
}

function AllocationEditor({
  candidate,
  value,
  disabled,
  onChange,
}: Readonly<{
  candidate: Candidate;
  value: AllocationDraft;
  disabled: boolean;
  onChange: (patch: Partial<AllocationDraft>) => void;
}>) {
  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div>
        <strong>{candidate.targetId}</strong>
        <p className="text-xs text-muted-foreground">
          Outstanding API: {candidate.outstandingMinor} {candidate.currency}
        </p>
      </div>
      <FieldGroup className="grid gap-4 md:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${candidate.id}-target`}>Target amount</FieldLabel>
          <Input
            id={`${candidate.id}-target`}
            value={value.targetAmountMinor}
            onChange={(event) => onChange({ targetAmountMinor: event.target.value })}
            readOnly={disabled}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${candidate.id}-base`}>Base amount</FieldLabel>
          <Input
            id={`${candidate.id}-base`}
            value={value.baseAmountMinor}
            onChange={(event) => onChange({ baseAmountMinor: event.target.value })}
            readOnly={disabled}
          />
        </Field>
      </FieldGroup>
    </div>
  );
}

function AdjustmentEditor({
  adjustments,
  onChange,
  disabled,
}: Readonly<{
  adjustments: AdjustmentDraft[];
  onChange: (next: AdjustmentDraft[]) => void;
  disabled: boolean;
}>) {
  const empty = {
    kind: "bank_fee" as const,
    accountCode: "",
    side: "debit" as const,
    baseAmountMinor: "",
    description: "",
  };
  const [draft, setDraft] = useState<Omit<AdjustmentDraft, "id">>(empty);
  function add() {
    if (!draft.accountCode || !draft.baseAmountMinor || !draft.description) return;
    onChange([...adjustments, { ...draft, id: crypto.randomUUID() }]);
    setDraft(empty);
  }
  return (
    <div className="flex flex-col gap-3">
      <div>
        <strong>Adjustment riêng biệt</strong>
        <p className="text-xs text-muted-foreground">
          Bank fee, FX gain/loss và suspense không gộp vào allocation.
        </p>
      </div>
      <FieldGroup className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Field>
          <FieldLabel htmlFor="adjust-kind">Loại</FieldLabel>
          <Select
            value={draft.kind}
            onValueChange={(value) =>
              setDraft({ ...draft, kind: value as AdjustmentDraft["kind"] })
            }
            disabled={disabled}
          >
            <SelectTrigger id="adjust-kind">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {["bank_fee", "fx_gain", "fx_loss", "suspense"].map((kind) => (
                  <SelectItem key={kind} value={kind}>
                    {kind.replaceAll("_", " ")}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="adjust-account">Account code</FieldLabel>
          <Input
            id="adjust-account"
            value={draft.accountCode}
            onChange={(event) => setDraft({ ...draft, accountCode: event.target.value })}
            readOnly={disabled}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="adjust-side">Side</FieldLabel>
          <Select
            value={draft.side}
            onValueChange={(value) => setDraft({ ...draft, side: value as "debit" | "credit" })}
            disabled={disabled}
          >
            <SelectTrigger id="adjust-side">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="debit">Debit</SelectItem>
                <SelectItem value="credit">Credit</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="adjust-base">Base amount</FieldLabel>
          <Input
            id="adjust-base"
            value={draft.baseAmountMinor}
            onChange={(event) => setDraft({ ...draft, baseAmountMinor: event.target.value })}
            readOnly={disabled}
          />
        </Field>
        <Field className="md:col-span-2">
          <FieldLabel htmlFor="adjust-description">Diễn giải</FieldLabel>
          <Input
            id="adjust-description"
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            readOnly={disabled}
          />
        </Field>
      </FieldGroup>
      {!disabled ? (
        <div>
          <Button type="button" variant="outline" onClick={add}>
            Thêm adjustment
          </Button>
        </div>
      ) : null}
      {adjustments.map((adjustment) => (
        <div
          className="flex flex-wrap items-center gap-2 rounded-md border p-2"
          key={adjustment.id}
        >
          <Badge variant="outline">{adjustment.kind}</Badge>
          <MoneyCell minor={adjustment.baseAmountMinor} />
          <span>
            {adjustment.accountCode} · {adjustment.side} · {adjustment.description}
          </span>
          {!disabled ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(adjustments.filter((item) => item.id !== adjustment.id))}
            >
              Bỏ
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
