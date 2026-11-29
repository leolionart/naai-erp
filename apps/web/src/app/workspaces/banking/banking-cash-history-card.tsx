"use client";

import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type BankingRow,
  type CashMovementDirection,
  cashMovementDirection,
  textField,
} from "./banking-queries";
import { bankingTransactionColumns } from "./banking-reconciliation-queue-card";

const cashHistoryColumns: readonly FinancialColumn<BankingRow>[] = [
  bankingTransactionColumns[0]!,
  bankingTransactionColumns[1]!,
  {
    id: "direction",
    header: "Loại biến động",
    cell: (row) => (
      <Badge variant="outline">
        {cashMovementDirection(row) === "deposit"
          ? "Nộp tiền"
          : cashMovementDirection(row) === "withdrawal"
            ? "Rút tiền"
            : "Chưa xác định"}
      </Badge>
    ),
  },
  bankingTransactionColumns[2]!,
  bankingTransactionColumns[3]!,
  bankingTransactionColumns[4]!,
];

export function BankingCashHistoryCard({
  cashAccounts,
  cashFundHistory,
  loading,
  filters,
  onFiltersChange,
}: Readonly<{
  cashAccounts: readonly BankingRow[];
  cashFundHistory: BankingRow[];
  loading: boolean;
  filters: { accountId: string; direction: CashMovementDirection };
  onFiltersChange: (next: { accountId: string; direction: CashMovementDirection }) => void;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lịch sử nộp/rút quỹ tiền mặt</CardTitle>
        <CardDescription>
          Toàn bộ biến động của quỹ tiền mặt doanh nghiệp, bao gồm cả giao dịch đang xử lý, đã đối
          soát hoặc đã bỏ qua.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FieldGroup className="grid gap-4 md:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="cash-history-account-filter">Quỹ tiền mặt</FieldLabel>
            <Select
              value={filters.accountId || "all"}
              onValueChange={(value) =>
                onFiltersChange({
                  ...filters,
                  accountId: value === "all" ? "" : value,
                })
              }
            >
              <SelectTrigger id="cash-history-account-filter">
                <SelectValue placeholder="Tất cả quỹ tiền mặt" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Tất cả quỹ tiền mặt</SelectItem>
                  {cashAccounts.map((account) => (
                    <SelectItem key={textField(account, "id")} value={textField(account, "id")}>
                      {textField(account, "displayName", "name") || textField(account, "id")}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="cash-history-direction-filter">Loại biến động</FieldLabel>
            <Select
              value={filters.direction || "all"}
              onValueChange={(value) =>
                onFiltersChange({
                  ...filters,
                  direction: value === "deposit" || value === "withdrawal" ? value : "",
                })
              }
            >
              <SelectTrigger id="cash-history-direction-filter">
                <SelectValue placeholder="Tất cả nộp/rút" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Tất cả nộp/rút</SelectItem>
                  <SelectItem value="deposit">Nộp tiền</SelectItem>
                  <SelectItem value="withdrawal">Rút tiền</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
        <FinancialDataTable
          rows={cashFundHistory}
          columns={cashHistoryColumns}
          rowKey={(row) => textField(row, "id", "providerTransactionId") || JSON.stringify(row)}
          loading={loading}
          emptyTitle="Chưa có biến động quỹ tiền mặt"
          emptyDescription="Không có giao dịch nộp/rút phù hợp với bộ lọc hiện tại."
        />
      </CardContent>
    </Card>
  );
}
