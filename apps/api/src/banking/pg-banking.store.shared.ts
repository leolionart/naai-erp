import { createHash } from "node:crypto";

export type ParsedBankRow = Record<string, string>;
export type NormalizedBankRow = {
  providerTransactionId?: string;
  bookingDate: string;
  valueDate?: string;
  amountMinor: string;
  currency: string;
  reference?: string;
  description: string;
  counterpartyName?: string;
  fingerprint: string;
  formulaRisk: boolean;
};

export const REQUIRED = ["bookingDate", "amountMinor", "currency", "description"] as const;
export const DEFAULT_COLUMNS: Readonly<Record<string, string>> = {
  providerTransactionId: "provider_transaction_id",
  bookingDate: "booking_date",
  valueDate: "value_date",
  amountMinor: "amount_minor",
  currency: "currency",
  reference: "reference",
  description: "description",
  counterpartyName: "counterparty",
};

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const canonicalText = (value: string | undefined) =>
  value?.normalize("NFKC").trim().replace(/\s+/g, " ") || undefined;
