"use client";

import { FileUpIcon, PlusIcon, RefreshCwIcon } from "lucide-react";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  type BankingRow,
  type MoneyLedgerAccountRow,
  financialAccountLabel,
  textField,
} from "./banking-queries";

export function BankingAccountsCard({
  accountsCount,
  displayedAccounts,
  moneyLedgerRows,
  busy,
  onLoad,
  onOpenImport,
  onOpenCreateAccount,
}: Readonly<{
  accountsCount: number;
  displayedAccounts: BankingRow[];
  moneyLedgerRows: readonly MoneyLedgerAccountRow[];
  busy: boolean;
  onLoad: () => void;
  onOpenImport: () => void;
  onOpenCreateAccount: () => void;
}>) {
  const accountColumns: readonly FinancialColumn<BankingRow>[] = [
    {
      id: "name",
      header: "Tài khoản",
      cell: (row) => {
        const label = financialAccountLabel(row);
        return (
          <div className="flex flex-col gap-1">
            <strong>{label.displayName}</strong>
            <span className="text-xs text-muted-foreground">
              {label.bankLabel} · {label.identifierLabel}
            </span>
          </div>
        );
      },
    },
    {
      id: "type",
      header: "Loại",
      cell: (row) => {
        const kind = textField(row, "kind", "accountType", "type");
        return (
          <Badge variant="outline">
            {kind === "bank"
              ? "Ngân hàng"
              : kind === "cash"
                ? "Tiền mặt"
                : kind === "transit"
                  ? "Trung chuyển"
                  : kind || "—"}
          </Badge>
        );
      },
    },
    { id: "currency", header: "Tiền tệ", cell: (row) => textField(row, "currency") || "—" },
    {
      id: "balance",
      header: "Số dư sổ cái",
      align: "right",
      cell: (row) => {
        const ledgerCode = textField(row, "ledgerAccountCode", "ledgerAccountId");
        const balance = moneyLedgerRows.find((item) => item.code === ledgerCode);
        return (
          <div className="flex flex-col items-end gap-1">
            <MoneyCell minor={balance?.closingNetMinor ?? "0"} />
            <span className="text-xs text-muted-foreground">
              {balance?.lineCount ?? 0} dòng đã ghi sổ
            </span>
          </div>
        );
      },
    },
    {
      id: "ledger",
      header: "TK sổ cái",
      cell: (row) => textField(row, "ledgerAccountCode", "ledgerAccountId") || "—",
    },
    {
      id: "state",
      header: "Trạng thái",
      cell: (row) =>
        textField(row, "status") === "system" ? (
          <Badge variant="secondary">Tài khoản hệ thống</Badge>
        ) : (
          <StatusBadge status={textField(row, "state", "status") || "active"} />
        ),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Tài khoản ngân hàng và tiền mặt</CardTitle>
          <CardDescription>
            Tài khoản tiền của doanh nghiệp, tách biệt với thông tin ngân hàng của khách hàng và nhà
            cung cấp.
          </CardDescription>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0 sm:justify-end">
          <Button variant="outline" onClick={onLoad} disabled={busy}>
            {busy ? <Spinner /> : <RefreshCwIcon data-icon="inline-start" />}
            Tải dữ liệu
          </Button>
          <Button variant="outline" onClick={onOpenImport} disabled={!accountsCount}>
            <FileUpIcon data-icon="inline-start" />
            Import CSV
          </Button>
          <Button onClick={onOpenCreateAccount}>
            <PlusIcon data-icon="inline-start" />
            Thêm tài khoản
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <FinancialDataTable
          rows={displayedAccounts}
          columns={accountColumns}
          rowKey={(row) => textField(row, "id") || JSON.stringify(row)}
          loading={busy && !accountsCount}
          emptyTitle="Chưa có tài khoản tiền"
          emptyDescription="Tạo tài khoản ngân hàng hoặc quỹ tiền mặt trước khi import sao kê."
        />
      </CardContent>
    </Card>
  );
}
