import type {
  InternalTransferFee,
  OwnedTransferTransaction,
  TransferLeg,
  TransferLegRole,
} from "./internal-transfers-types.js";

export const required = (value: string, label: string) => {
  const normalized = value.trim();
  if (!normalized) throw new Error(`${label} is required`);
  return normalized;
};

export function isoDate(value: string, label: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw new Error(`${label} must be an ISO date`);
  }
  return value;
}

export function absolute(value: bigint) {
  return value < 0n ? -value : value;
}

export function validateTransaction(transaction: OwnedTransferTransaction, role: TransferLegRole) {
  required(transaction.id, "Transfer transaction ID");
  required(transaction.financialAccountId, "Financial account ID");
  required(transaction.ledgerAccountId, "Ledger account ID");
  required(transaction.currency, "Transfer currency");
  isoDate(transaction.bookingDate, "Transfer booking date");
  if (transaction.amountMinor === 0n) throw new Error("Transfer transaction amount cannot be zero");
  if (role === "source" && transaction.amountMinor >= 0n) {
    throw new Error("Source transfer transaction must be an outflow");
  }
  if (role === "destination" && transaction.amountMinor <= 0n) {
    throw new Error("Destination transfer transaction must be an inflow");
  }
  if (["reconciled", "ignored"].includes(transaction.state)) {
    throw new Error("Locked bank transaction cannot enter an internal transfer");
  }
}

export function createLeg(input: {
  role: TransferLegRole;
  transaction: OwnedTransferTransaction;
  principalAmountMinor: bigint;
  baseAmountMinor: bigint;
  embeddedFeeMinor: bigint;
}): TransferLeg {
  validateTransaction(input.transaction, input.role);
  if (input.principalAmountMinor <= 0n || input.baseAmountMinor <= 0n) {
    throw new Error("Transfer principal and base amounts must be positive");
  }
  const statementAmountMinor = absolute(input.transaction.amountMinor);
  const expectedStatement =
    input.role === "source"
      ? input.principalAmountMinor + input.embeddedFeeMinor
      : input.principalAmountMinor;
  if (statementAmountMinor !== expectedStatement) {
    throw new Error("Transfer statement amount does not equal explicit principal and fee");
  }
  return Object.freeze({
    role: input.role,
    transaction: Object.freeze({ ...input.transaction }),
    statementAmountMinor,
    principalAmountMinor: input.principalAmountMinor,
    baseAmountMinor: input.baseAmountMinor,
  });
}

export function validateFee(fee: InternalTransferFee | undefined) {
  if (!fee) return undefined;
  if (fee.amountMinor <= 0n || fee.baseAmountMinor <= 0n) {
    throw new Error("Transfer fee amounts must be positive");
  }
  required(fee.expenseAccountId, "Transfer fee expense account");
  required(fee.reason, "Transfer fee reason");
  if (fee.mode === "separate_transaction" && (!fee.transactionId?.trim() || !fee.transaction)) {
    throw new Error("Separate bank fee requires its own resolved transaction leg");
  }
  if (fee.mode === "embedded" && fee.transactionId) {
    throw new Error("Embedded bank fee cannot reference a separate transaction");
  }
  return Object.freeze({ ...fee });
}

export function validatePair(source: TransferLeg, destination: TransferLeg, currency: string) {
  if (source.transaction.id === destination.transaction.id) {
    throw new Error("Internal transfer legs require distinct bank transactions");
  }
  if (source.transaction.financialAccountId === destination.transaction.financialAccountId) {
    throw new Error("Internal transfer legs require distinct owned accounts");
  }
  if (source.transaction.currency !== currency || destination.transaction.currency !== currency) {
    throw new Error("Cross-currency internal transfer requires explicit reviewed FX handling");
  }
  if (
    source.principalAmountMinor !== destination.principalAmountMinor ||
    source.baseAmountMinor !== destination.baseAmountMinor
  ) {
    throw new Error("Internal transfer principal must match exactly between both legs");
  }
}
