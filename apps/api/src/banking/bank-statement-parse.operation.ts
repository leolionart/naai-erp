import { parse } from "csv-parse/sync";
import type { PgBankingStore } from "./pg-banking.store.js";
import {
  type ParsedBankRow,
  type NormalizedBankRow,
  REQUIRED,
  DEFAULT_COLUMNS,
  sha256,
  canonicalText,
} from "./pg-banking.store.shared.js";

export function parseCsvOperation(this: PgBankingStore, csvText: string): ParsedBankRow[] {
  try {
    const rows = parse(csvText, {
      bom: true,
      columns: (headers: string[]) => {
        const normalized = headers.map((header) => header.trim());
        if (new Set(normalized).size !== normalized.length)
          throw new Error("BANK_IMPORT_DUPLICATE_HEADER");
        return normalized;
      },
      skip_empty_lines: true,
      trim: false,
      relax_column_count: false,
    }) as ParsedBankRow[];
    if (rows.length === 0) throw new Error("BANK_IMPORT_EMPTY");
    return rows;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("BANK_IMPORT_")) throw error;
    throw new Error("BANK_IMPORT_CSV_INVALID");
  }
}

export function normalizeRowOperation(
  this: PgBankingStore,
  raw: ParsedBankRow,
  mapping: Readonly<Record<string, string>> | undefined,
  accountCurrency: string,
): NormalizedBankRow {
  const columns = { ...DEFAULT_COLUMNS, ...(mapping ?? {}) };
  for (const name of REQUIRED)
    if (!columns[name] || raw[columns[name]!] === undefined)
      throw new Error("BANK_IMPORT_REQUIRED_COLUMN_MISSING");
  const value = (name: string) => canonicalText(raw[columns[name]!]);
  const bookingDate = value("bookingDate")!;
  const valueDate = value("valueDate");
  const amountMinor = value("amountMinor")!;
  const currency = value("currency")!.toUpperCase();
  const description = value("description")!;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate) ||
    (valueDate && !/^\d{4}-\d{2}-\d{2}$/.test(valueDate))
  )
    throw new Error("BANK_IMPORT_DATE_INVALID");
  if (!/^-?\d+$/.test(amountMinor) || BigInt(amountMinor) === 0n)
    throw new Error("BANK_IMPORT_AMOUNT_INVALID");
  if (!/^[A-Z]{3}$/.test(currency) || currency !== accountCurrency)
    throw new Error("BANK_IMPORT_CURRENCY_INVALID");
  if (!description) throw new Error("BANK_IMPORT_DESCRIPTION_REQUIRED");
  const reference = value("reference");
  const counterpartyName = value("counterpartyName");
  const providerTransactionId = value("providerTransactionId");
  const formulaRisk = [reference, description, counterpartyName, providerTransactionId].some(
    (field) => field !== undefined && /^[=+\-@]/.test(field),
  );
  const fingerprint = sha256(
    JSON.stringify([
      bookingDate,
      valueDate ?? null,
      BigInt(amountMinor).toString(),
      currency,
      reference ?? null,
      description,
      counterpartyName ?? null,
    ]),
  );
  return {
    ...(providerTransactionId ? { providerTransactionId } : {}),
    bookingDate,
    ...(valueDate ? { valueDate } : {}),
    amountMinor: BigInt(amountMinor).toString(),
    currency,
    ...(reference ? { reference } : {}),
    description,
    ...(counterpartyName ? { counterpartyName } : {}),
    fingerprint,
    formulaRisk,
  };
}
