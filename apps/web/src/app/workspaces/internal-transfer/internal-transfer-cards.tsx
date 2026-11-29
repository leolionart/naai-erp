import type { ReactNode } from "react";
import Link from "next/link";
import { formatIsoDate } from "@/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoneyCell } from "@/components/financial/money-cell";
import type {
  InternalTransferAttemptContract,
  TransferFeeContract,
  TransferLegContract,
} from "@naai-erp/contracts";

export function Meta({ label, node }: Readonly<{ label: string; node: ReactNode }>) {
  return (
    <div>
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="mt-1">{node}</div>
    </div>
  );
}

export function TransactionCard({
  title,
  leg,
  missing,
}: Readonly<{ title: string; leg?: TransferLegContract; missing: string }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{leg?.financialAccountId ?? missing}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {leg ? (
          <>
            <Meta
              label="Transaction ID"
              node={
                <Link
                  className="underline underline-offset-4"
                  href={`/banking/reconciliation/${encodeURIComponent(leg.transactionId)}`}
                >
                  {leg.transactionId}
                </Link>
              }
            />
            <Meta label="Ngày" node={formatIsoDate(leg.bookingDate)} />
            <Meta
              label="Statement amount"
              node={<MoneyCell minor={leg.statementAmountMinor} className="text-left" />}
            />
            <Meta
              label="Principal"
              node={<MoneyCell minor={leg.principalAmountMinor} className="text-left" />}
            />
            <Meta
              label="Journal"
              node={
                leg.journalId ? (
                  <Link
                    className="underline underline-offset-4"
                    href={`/accounting/journals?journalId=${encodeURIComponent(leg.journalId)}`}
                  >
                    {leg.journalId}
                  </Link>
                ) : (
                  "—"
                )
              }
            />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{missing}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function FeeCard({ fee }: Readonly<{ fee?: TransferFeeContract }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Phí ngân hàng tách riêng</CardTitle>
        <CardDescription>Fee không làm giảm principal một cách ngầm định.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Meta label="Mode" node={fee?.mode ?? "—"} />
        <Meta
          label="Amount"
          node={fee ? <MoneyCell minor={fee.amountMinor} className="text-left" /> : "—"}
        />
        <Meta label="Expense account" node={fee?.expenseAccountId ?? "—"} />
        <Meta
          label="Journal"
          node={
            fee?.journalId ? (
              <Link
                className="underline underline-offset-4"
                href={`/accounting/journals?journalId=${encodeURIComponent(fee.journalId)}`}
              >
                {fee.journalId}
              </Link>
            ) : (
              "—"
            )
          }
        />
      </CardContent>
    </Card>
  );
}

export function JournalAndDrilldown({
  attempt,
}: Readonly<{ attempt?: InternalTransferAttemptContract }>) {
  const journals = Array.isArray(attempt?.journalIds) ? attempt.journalIds.map(String) : [];
  const reversals = Array.isArray(attempt?.reversalJournalIds)
    ? attempt.reversalJournalIds.map(String)
    : [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Journal readback và drill-down</CardTitle>
        <CardDescription>
          Principal chỉ qua bank/transit; fee có account riêng. Frontend không tạo posting lines.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {journals.map((id) => (
          <Button key={id} variant="outline" asChild>
            <Link href={`/accounting/journals?journalId=${encodeURIComponent(id)}`}>
              Journal {id}
            </Link>
          </Button>
        ))}
        {reversals.map((id) => (
          <Button key={id} variant="outline" asChild>
            <Link href={`/accounting/journals?journalId=${encodeURIComponent(id)}`}>
              Reversal {id}
            </Link>
          </Button>
        ))}
        {!journals.length && !reversals.length ? (
          <p className="text-sm text-muted-foreground">
            Journal/reversal IDs xuất hiện từ API readback sau mutation.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
