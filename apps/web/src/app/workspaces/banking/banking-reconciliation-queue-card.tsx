"use client";

import Link from "next/link";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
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
import { formatIsoDate } from "@/lib/format";
import { type BankingRow, signedAmount, textField } from "./banking-queries";

export const bankingTransactionColumns: readonly FinancialColumn<BankingRow>[] = [
  {
    id: "date",
    header: "Ngày",
    cell: (row) => formatIsoDate(textField(row, "bookedDate", "transactionDate", "valueDate")),
  },
  {
    id: "reference",
    header: "Nội dung / đối tác",
    cell: (row) => (
      <div className="flex min-w-52 flex-col gap-1">
        <Link
          className="font-medium underline-offset-4 hover:underline"
          href={`/banking/reconciliation/${encodeURIComponent(textField(row, "id"))}`}
        >
          {textField(row, "reference", "description") || textField(row, "id") || "—"}
        </Link>
        <span className="text-xs text-muted-foreground">
          {textField(row, "counterpartyName", "counterparty") || "Không rõ đối tác"}
        </span>
      </div>
    ),
  },
  {
    id: "account",
    header: "Tài khoản tiền",
    cell: (row) => textField(row, "financialAccountId", "bankAccountId", "accountId") || "—",
  },
  {
    id: "amount",
    header: "Số tiền",
    align: "right",
    cell: (row) => <MoneyCell signed minor={signedAmount(row)} />,
  },
  {
    id: "state",
    header: "Trạng thái",
    cell: (row) => <StatusBadge status={textField(row, "state") || "imported"} />,
  },
];

export function BankingReconciliationQueueCard({
  accounts,
  visibleTransactions,
  loading,
  filters,
  onFiltersChange,
}: Readonly<{
  accounts: readonly BankingRow[];
  visibleTransactions: BankingRow[];
  loading: boolean;
  filters: { query: string; accountId: string; state: string };
  onFiltersChange: (next: { query: string; accountId: string; state: string }) => void;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Hàng chờ đối soát</CardTitle>
        <CardDescription>
          Mở từng giao dịch để xem candidate, phân bổ một phần, phí ngân hàng và chênh lệch tỷ giá
          trước khi ghi nhận đối soát.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FieldGroup className="grid gap-4 md:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="banking-query">Tìm giao dịch</FieldLabel>
            <Input
              id="banking-query"
              placeholder="Nội dung, tham chiếu, đối tác"
              value={filters.query}
              onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="banking-account-filter">Tài khoản</FieldLabel>
            <Select
              value={filters.accountId || "all"}
              onValueChange={(value) =>
                onFiltersChange({
                  ...filters,
                  accountId: value === "all" ? "" : value,
                })
              }
            >
              <SelectTrigger id="banking-account-filter">
                <SelectValue placeholder="Tất cả tài khoản" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Tất cả tài khoản</SelectItem>
                  {accounts.map((account) => (
                    <SelectItem key={textField(account, "id")} value={textField(account, "id")}>
                      {textField(account, "displayName", "name") || textField(account, "id")}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="banking-state-filter">Trạng thái</FieldLabel>
            <Select
              value={filters.state || "all"}
              onValueChange={(value) =>
                onFiltersChange({
                  ...filters,
                  state: value === "all" ? "" : value,
                })
              }
            >
              <SelectTrigger id="banking-state-filter">
                <SelectValue placeholder="Tất cả trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Tất cả trạng thái</SelectItem>
                  {[
                    "imported",
                    "suggested",
                    "matched",
                    "reconciled",
                    "ignored",
                    "needs_review",
                  ].map((state) => (
                    <SelectItem key={state} value={state}>
                      {state.replaceAll("_", " ")}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
        <FinancialDataTable
          rows={visibleTransactions}
          columns={bankingTransactionColumns}
          rowKey={(row) => textField(row, "id", "providerTransactionId") || JSON.stringify(row)}
          loading={loading}
          emptyTitle="Chưa có giao dịch"
          emptyDescription="Không còn giao dịch đang chờ đối soát trong bộ lọc hiện tại."
        />
      </CardContent>
    </Card>
  );
}
