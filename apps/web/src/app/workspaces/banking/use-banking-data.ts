"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  createApiClient,
  DEFAULT_API_CONNECTION,
  loadApiToken,
  loadConnectionSettings,
  saveApiToken,
  saveConnectionSettings,
  type ApiConnectionSettingsV1,
} from "@/lib/api";
import {
  type BankingRow,
  type CashMovementDirection,
  bankingItems,
  combinedMoneyAccountRows,
  filterBankTransactions,
  filterCashFundTransactions,
  maskedIdentifier,
  moneyLedgerAccounts,
  readCsv,
  textField,
} from "./banking-queries";

export function useBankingData() {
  const [connection, setConnection] = useState<ApiConnectionSettingsV1>(DEFAULT_API_CONNECTION);
  const [token, setToken] = useState("");
  const [accounts, setAccounts] = useState<BankingRow[]>([]);
  const [transactions, setTransactions] = useState<BankingRow[]>([]);
  const [ledgerAccounts, setLedgerAccounts] = useState<BankingRow[]>([]);
  const [trialBalanceRows, setTrialBalanceRows] = useState<BankingRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("Sẵn sàng tải tài khoản và giao dịch tiền.");
  const [accountDialog, setAccountDialog] = useState(false);
  const [importDialog, setImportDialog] = useState(false);
  const [queueFilters, setQueueFilters] = useState({ query: "", accountId: "", state: "" });
  const [cashHistoryFilters, setCashHistoryFilters] = useState<{
    accountId: string;
    direction: CashMovementDirection;
  }>({ accountId: "", direction: "" });

  useEffect(() => {
    setConnection(loadConnectionSettings(window.localStorage));
    setToken(loadApiToken(window.sessionStorage));
  }, []);

  const client = useMemo(
    () =>
      createApiClient({
        connection: () => connection,
        token: () => token,
      }),
    [connection, token],
  );

  const visibleTransactions = useMemo(
    () =>
      filterBankTransactions(
        transactions.filter((row) => !["reconciled", "ignored"].includes(textField(row, "state"))),
        queueFilters,
      ),
    [queueFilters, transactions],
  );

  const cashAccounts = useMemo(
    () =>
      accounts.filter((account) => textField(account, "kind", "accountType", "type") === "cash"),
    [accounts],
  );

  const cashFundHistory = useMemo(
    () => filterCashFundTransactions(transactions, accounts, cashHistoryFilters),
    [accounts, cashHistoryFilters, transactions],
  );

  const moneyLedgerRows = useMemo(
    () => moneyLedgerAccounts(ledgerAccounts, trialBalanceRows, accounts),
    [accounts, ledgerAccounts, trialBalanceRows],
  );
  const displayedAccounts = useMemo(
    () => combinedMoneyAccountRows(accounts, moneyLedgerRows),
    [accounts, moneyLedgerRows],
  );

  function persistConnection(nextConnection = connection, nextToken = token) {
    setConnection(saveConnectionSettings(window.localStorage, nextConnection));
    setToken(saveApiToken(window.sessionStorage, nextToken));
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      persistConnection();
      await work();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể hoàn tất yêu cầu.");
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    await run(async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [accountPayload, transactionPayload, ledgerPayload, trialBalancePayload] =
        await Promise.all([
          client.data<unknown>("banking/accounts"),
          client.data<unknown>("banking/transactions"),
          client.data<unknown>("master-data/accounts"),
          client.data<unknown>(
            `reports/trial-balance?startsOn=2000-01-01&endsOn=${encodeURIComponent(today)}`,
          ),
        ]);
      const nextAccounts = bankingItems(accountPayload);
      const nextTransactions = bankingItems(transactionPayload);
      setAccounts(nextAccounts);
      setTransactions(nextTransactions);
      setLedgerAccounts(bankingItems(ledgerPayload));
      setTrialBalanceRows(bankingItems(trialBalancePayload));
      setNotice(`Đã tải ${nextAccounts.length} tài khoản và ${nextTransactions.length} giao dịch.`);
    });
  }

  useEffect(() => {
    if (token) void load();
  }, [token]);

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await run(async () => {
      await client.data("banking/accounts", {
        method: "POST",
        body: {
          schemaVersion: 1,
          code: form.get("code"),
          displayName: form.get("displayName"),
          kind: form.get("kind"),
          currency: form.get("currency"),
          ledgerAccountCode: form.get("ledgerAccountCode"),
          ...(form.get("kind") === "bank"
            ? {
                bankCode: form.get("bankCode") || undefined,
                accountIdentity: form.get("accountIdentity") || undefined,
                maskedIdentifier: maskedIdentifier(String(form.get("accountIdentity") ?? "")),
              }
            : {}),
        },
      });
      setAccountDialog(false);
      setNotice("Đã tạo tài khoản tiền.");
      await load();
    });
  }

  async function importCsv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) {
      setError("Vui lòng chọn file CSV sao kê.");
      return;
    }
    await run(async () => {
      const csvText = await readCsv(file);
      const result = await client.data<BankingRow>("banking/imports", {
        method: "POST",
        body: {
          schemaVersion: 1,
          financialAccountId: form.get("financialAccountId"),
          adapterId: "generic-csv",
          adapterVersion: 1,
          filename: file.name,
          csvText,
        },
      });
      const imported = textField(result, "importedCount", "createdCount") || "0";
      const duplicates = textField(result, "duplicateCount", "duplicates") || "0";
      setImportDialog(false);
      setNotice(`Import hoàn tất: ${imported} giao dịch mới, ${duplicates} giao dịch trùng.`);
      await load();
    });
  }

  return {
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
  };
}
