"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BankingAccountsCard } from "./banking-accounts-card";
import { BankingCashHistoryCard } from "./banking-cash-history-card";
import { CreateBankingAccountDialog, ImportStatementCsvDialog } from "./banking-dialogs";
import { BankingReconciliationQueueCard } from "./banking-reconciliation-queue-card";
import { useBankingData } from "./use-banking-data";

export function BankingWorkspace() {
  const {
    accounts,
    transactions,
    displayedAccounts,
    moneyLedgerRows,
    cashAccounts,
    cashFundHistory,
    visibleTransactions,
    busy,
    error,
    notice,
    accountDialog,
    setAccountDialog,
    importDialog,
    setImportDialog,
    queueFilters,
    setQueueFilters,
    cashHistoryFilters,
    setCashHistoryFilters,
    load,
    createAccount,
    importCsv,
  } = useBankingData();

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể hoàn tất thao tác</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <BankingAccountsCard
        accountsCount={accounts.length}
        displayedAccounts={displayedAccounts}
        moneyLedgerRows={moneyLedgerRows}
        busy={busy}
        onLoad={() => void load()}
        onOpenImport={() => setImportDialog(true)}
        onOpenCreateAccount={() => setAccountDialog(true)}
      />

      <BankingCashHistoryCard
        cashAccounts={cashAccounts}
        cashFundHistory={cashFundHistory}
        loading={busy && !transactions.length}
        filters={cashHistoryFilters}
        onFiltersChange={setCashHistoryFilters}
      />

      <BankingReconciliationQueueCard
        accounts={accounts}
        visibleTransactions={visibleTransactions}
        loading={busy && !transactions.length}
        filters={queueFilters}
        onFiltersChange={setQueueFilters}
      />

      <CreateBankingAccountDialog
        open={accountDialog}
        busy={busy}
        onOpenChange={setAccountDialog}
        onSubmit={(event) => void createAccount(event)}
      />

      <ImportStatementCsvDialog
        open={importDialog}
        accounts={accounts}
        busy={busy}
        onOpenChange={setImportDialog}
        onSubmit={(event) => void importCsv(event)}
      />
    </div>
  );
}
