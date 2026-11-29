export type BankingRow = Record<string, unknown>;

export function bankingItems(payload: unknown): BankingRow[] {
  if (Array.isArray(payload)) return payload as BankingRow[];
  if (!payload || typeof payload !== "object") return [];
  const record = payload as BankingRow;
  if (Array.isArray(record.items)) return record.items as BankingRow[];
  if (Array.isArray(record.rows)) return record.rows as BankingRow[];
  return [];
}

export function filterBankTransactions(
  rows: readonly BankingRow[],
  input: { query: string; accountId: string; state: string },
) {
  const query = input.query.trim().toLowerCase();
  return rows.filter((row) => {
    const accountId = textField(row, "financialAccountId", "bankAccountId", "accountId");
    const state = textField(row, "state");
    return (
      (!input.accountId || accountId === input.accountId) &&
      (!input.state || state === input.state) &&
      (!query || JSON.stringify(row).toLowerCase().includes(query))
    );
  });
}

export type CashMovementDirection = "" | "deposit" | "withdrawal";

export function cashMovementDirection(row: BankingRow): Exclude<CashMovementDirection, ""> | "" {
  try {
    const amount = BigInt(signedAmount(row));
    if (amount > 0n) return "deposit";
    if (amount < 0n) return "withdrawal";
  } catch {
    // Keep malformed/unknown amounts visible in the unfiltered history.
  }
  return "";
}

export function filterCashFundTransactions(
  rows: readonly BankingRow[],
  accounts: readonly BankingRow[],
  input: { accountId: string; direction: CashMovementDirection },
) {
  const cashAccountIds = new Set(
    accounts
      .filter((account) => textField(account, "kind", "accountType", "type") === "cash")
      .map((account) => textField(account, "id"))
      .filter(Boolean),
  );
  return rows.filter((row) => {
    const accountId = textField(row, "financialAccountId", "bankAccountId", "accountId");
    return (
      cashAccountIds.has(accountId) &&
      (!input.accountId || accountId === input.accountId) &&
      (!input.direction || cashMovementDirection(row) === input.direction)
    );
  });
}

export function textField(row: BankingRow, ...names: string[]): string {
  for (const name of names) {
    const snake = name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    const value = row[name] ?? row[snake];
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  return "";
}

export function signedAmount(row: BankingRow): string {
  const direct = textField(row, "amountMinor", "signedAmountMinor");
  if (direct) return direct;
  const inflow = textField(row, "inflowMinor", "debitMinor");
  if (inflow) return inflow;
  const outflow = textField(row, "outflowMinor", "creditMinor");
  return outflow ? `-${outflow.replace(/^-/, "")}` : "0";
}

export function financialAccountLabel(row: BankingRow) {
  const id = textField(row, "id");
  const kind = textField(row, "kind", "accountType", "type");
  const displayName = textField(row, "displayName", "name");
  const bankCode = textField(row, "bankCode");
  const identifier = textField(row, "maskedIdentifier", "accountIdentifier");
  if (id === "bank-erp851-inferred-source") {
    return {
      displayName: "Tài khoản ngân hàng công ty",
      bankLabel: "Ngân hàng chưa cập nhật",
      identifierLabel: "Chưa cập nhật số tài khoản",
    };
  }
  if (kind === "transit") {
    return {
      displayName: displayName || "Tiền đang chuyển",
      bankLabel: "Tài khoản sổ cái",
      identifierLabel: "Không có số tài khoản",
    };
  }
  return {
    displayName: displayName.replace(/\s*\(suy luận\)\s*/giu, "").trim() || "—",
    bankLabel: bankCode || (kind === "cash" ? "Tiền mặt" : "Ngân hàng chưa cập nhật"),
    identifierLabel:
      identifier && !/suy luận|nguồn chưa đủ/iu.test(identifier)
        ? identifier
        : "Chưa cập nhật số tài khoản",
  };
}

export function moneyLedgerAccounts(
  masterAccounts: readonly BankingRow[],
  trialBalanceRows: readonly BankingRow[],
  financialAccounts: readonly BankingRow[],
) {
  const balances = new Map(
    trialBalanceRows.map((row) => [textField(row, "accountCode", "code"), row] as const),
  );
  return masterAccounts
    .filter((row) => /^(111|112|113)(?:-|$)/.test(textField(row, "code")))
    .map((row) => {
      const code = textField(row, "code");
      const balance = balances.get(code);
      return {
        code,
        name: textField(row, "name") || code,
        closingNetMinor: textField(balance ?? {}, "closingNetMinor") || "0",
        lineCount: textField(balance ?? {}, "lineCount") || "0",
        mappedAccountCount: financialAccounts.filter(
          (account) => textField(account, "ledgerAccountCode", "ledgerAccountId") === code,
        ).length,
      };
    });
}

export type MoneyLedgerAccountRow = ReturnType<typeof moneyLedgerAccounts>[number];

export function combinedMoneyAccountRows(
  financialAccounts: readonly BankingRow[],
  ledgerRows: ReturnType<typeof moneyLedgerAccounts>,
) {
  const mappedCodes = new Set(
    financialAccounts.map((row) => textField(row, "ledgerAccountCode", "ledgerAccountId")),
  );
  return [
    ...financialAccounts,
    ...ledgerRows
      .filter((row) => !mappedCodes.has(row.code))
      .map((row) => ({
        id: `ledger:${row.code}`,
        displayName: row.name,
        kind: "transit",
        currency: "VND",
        ledgerAccountCode: row.code,
        status: "system",
      })),
  ];
}

export function maskedIdentifier(value: string) {
  const normalized = value.trim();
  return normalized ? `•••• ${normalized.slice(-4)}` : undefined;
}

export async function readCsv(file: File) {
  if (!file.name.toLowerCase().endsWith(".csv")) throw new Error("Chỉ chấp nhận file CSV.");
  return file.text();
}
