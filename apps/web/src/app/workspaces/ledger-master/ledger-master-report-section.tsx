"use client";

import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ApiRow } from "./ledger-master-queries";
import { LabeledField, SimpleTable } from "./ledger-master-simple-table";

export function ReportSection({
  range,
  onRange,
  trialBalance,
  generalLedger,
  onLoad,
  busy,
}: {
  range: { from: string; to: string; accountCode: string };
  onRange: (range: { from: string; to: string; accountCode: string }) => void;
  trialBalance: ApiRow[];
  generalLedger: ApiRow[];
  onLoad: () => void;
  busy: boolean;
}) {
  return (
    <div>
      <FieldGroup className="grid gap-4 md:grid-cols-3">
        <LabeledField label="Từ ngày">
          <Input
            type="date"
            value={range.from}
            onChange={(e) => onRange({ ...range, from: e.target.value })}
          />
        </LabeledField>
        <LabeledField label="Đến ngày">
          <Input
            type="date"
            value={range.to}
            onChange={(e) => onRange({ ...range, to: e.target.value })}
          />
        </LabeledField>
        <LabeledField label="Tài khoản GL">
          <Input
            value={range.accountCode}
            onChange={(e) => onRange({ ...range, accountCode: e.target.value })}
            placeholder="Ví dụ 111"
          />
        </LabeledField>
      </FieldGroup>
      <Button type="button" disabled={busy} onClick={onLoad}>
        Chạy báo cáo
      </Button>
      <h3>Trial Balance</h3>
      <SimpleTable
        columns={[
          "accountCode",
          "openingDebitMinor",
          "openingCreditMinor",
          "periodDebitMinor",
          "periodCreditMinor",
          "closingNetMinor",
        ]}
        rows={trialBalance}
        amountColumns={
          new Set([
            "openingDebitMinor",
            "openingCreditMinor",
            "periodDebitMinor",
            "periodCreditMinor",
            "closingNetMinor",
          ])
        }
      />
      <h3>General Ledger</h3>
      <SimpleTable
        columns={[
          "journalDate",
          "accountCode",
          "lineDescription",
          "debitMinor",
          "creditMinor",
          "runningBalanceMinor",
        ]}
        rows={generalLedger}
        amountColumns={new Set(["debitMinor", "creditMinor", "runningBalanceMinor"])}
      />
    </div>
  );
}
