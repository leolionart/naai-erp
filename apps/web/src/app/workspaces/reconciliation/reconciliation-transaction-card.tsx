"use client";

import { RefreshCwIcon } from "lucide-react";
import { rowText, type JsonRow } from "@/components/banking/reconciliation-components";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { formatIsoDate } from "@/lib/format";
import type { LifecycleAction } from "./reconciliation-queries";

export function ReconciliationTransactionCard({
  transactionId,
  transaction,
  transactionState,
  reconciliationState,
  readOnly,
  busy,
  onLoad,
  onSuggest,
  onConfirmAction,
}: Readonly<{
  transactionId: string;
  transaction?: JsonRow;
  transactionState: string;
  reconciliationState: string;
  readOnly: boolean;
  busy: boolean;
  onLoad: () => void;
  onSuggest: () => void;
  onConfirmAction: (action: LifecycleAction) => void;
}>) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Giao dịch {transactionId}</CardTitle>
          <CardDescription>
            Nguồn import bất biến; số liệu và next actions đọc từ API.
          </CardDescription>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
          <Button variant="outline" onClick={onLoad} disabled={busy}>
            {busy ? <Spinner /> : <RefreshCwIcon data-icon="inline-start" />}
            Tải chi tiết
          </Button>
          {!readOnly ? (
            <Button variant="outline" onClick={onSuggest} disabled={busy || !transaction}>
              Chạy gợi ý
            </Button>
          ) : null}
          {reconciliationState === "matched" ? (
            <Button onClick={() => onConfirmAction("reconcile")}>Đối soát</Button>
          ) : null}
          {readOnly ? (
            <Button variant="destructive" onClick={() => onConfirmAction("unreconcile")}>
              Hủy đối soát
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metadata label="Ngày ghi sổ" value={formatIsoDate(rowText(transaction, "bookingDate"))} />
        <div>
          <span className="text-xs text-muted-foreground">Số tiền</span>
          {rowText(transaction, "amountMinor") ? (
            <MoneyCell minor={rowText(transaction, "amountMinor")} className="text-left" />
          ) : (
            <p>—</p>
          )}
        </div>
        <div>
          <span className="text-xs text-muted-foreground">Trạng thái</span>
          <p>{transactionState ? <StatusBadge status={transactionState} /> : "—"}</p>
        </div>
        <Metadata label="Source key" value={rowText(transaction, "sourceKey") || "—"} mono />
      </CardContent>
    </Card>
  );
}

function Metadata({
  label,
  value,
  mono = false,
}: Readonly<{ label: string; value: string; mono?: boolean }>) {
  return (
    <div>
      <span className="text-xs text-muted-foreground">{label}</span>
      <p className={mono ? "break-all font-mono text-xs" : undefined}>{value}</p>
    </div>
  );
}
