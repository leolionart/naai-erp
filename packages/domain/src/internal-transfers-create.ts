import type {
  InternalTransfer,
  InternalTransferAttempt,
  InternalTransferFee,
  OwnedTransferTransaction,
} from "./internal-transfers-types.js";
import {
  absolute,
  createLeg,
  required,
  validateFee,
  validatePair,
  validateTransaction,
} from "./internal-transfers-guards.js";
import { event } from "./internal-transfers-audit.js";

export function createInternalTransfer(input: {
  organizationId: string;
  id: string;
  principalAmountMinor: bigint;
  basePrincipalAmountMinor: bigint;
  currency: string;
  source?: OwnedTransferTransaction;
  destination?: OwnedTransferTransaction;
  fee?: InternalTransferFee;
  transitAccountId: string;
  postingMode?: "direct" | "transit";
  actorId: string;
  reason: string;
  idempotencyKey: string;
  commandFingerprint: string;
}): InternalTransfer {
  if (!input.source && !input.destination)
    throw new Error("Internal transfer requires at least one leg");
  if (input.principalAmountMinor <= 0n || input.basePrincipalAmountMinor <= 0n) {
    throw new Error("Transfer principal amounts must be positive");
  }
  const fee = validateFee(input.fee);
  if (fee && !input.source) {
    throw new Error("Transfer fee requires the source account leg");
  }
  const embeddedFeeMinor = fee?.mode === "embedded" ? fee.amountMinor : 0n;
  const source = input.source
    ? createLeg({
        role: "source",
        transaction: input.source,
        principalAmountMinor: input.principalAmountMinor,
        baseAmountMinor: input.basePrincipalAmountMinor,
        embeddedFeeMinor,
      })
    : undefined;
  const destination = input.destination
    ? createLeg({
        role: "destination",
        transaction: input.destination,
        principalAmountMinor: input.principalAmountMinor,
        baseAmountMinor: input.basePrincipalAmountMinor,
        embeddedFeeMinor: 0n,
      })
    : undefined;
  const currency = required(input.currency, "Transfer currency");
  if (fee?.mode === "separate_transaction") {
    validateTransaction(fee.transaction!, "source");
    if (
      fee.transaction!.id !== fee.transactionId ||
      absolute(fee.transaction!.amountMinor) !== fee.amountMinor ||
      fee.transaction!.currency !== currency ||
      fee.transaction!.financialAccountId !== source?.transaction.financialAccountId
    ) {
      throw new Error("Separate bank fee transaction does not match the explicit fee leg");
    }
  }
  if (source && destination) validatePair(source, destination, currency);
  if ((source?.transaction.currency ?? destination?.transaction.currency) !== currency) {
    throw new Error("Cross-currency internal transfer requires explicit reviewed FX handling");
  }
  const postingMode = source && destination ? (input.postingMode ?? "direct") : "transit";
  const attempt: InternalTransferAttempt = Object.freeze({
    attemptNumber: 1,
    state: source && destination ? "matched" : "pending_counterpart",
    ...(source ? { source } : {}),
    ...(destination ? { destination } : {}),
    ...(fee ? { fee } : {}),
    postingMode,
    transitAccountId: required(input.transitAccountId, "Transit account"),
    journalIds: Object.freeze([]),
    reversalJournalIds: Object.freeze([]),
  });
  return Object.freeze({
    organizationId: required(input.organizationId, "Organization ID"),
    id: required(input.id, "Internal transfer ID"),
    principalAmountMinor: input.principalAmountMinor,
    basePrincipalAmountMinor: input.basePrincipalAmountMinor,
    currency,
    attempts: Object.freeze([attempt]),
    events: Object.freeze([
      event({
        action: "create",
        actorId: input.actorId,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey,
        commandFingerprint: input.commandFingerprint,
        attemptNumber: 1,
      }),
    ]),
    version: 1,
  });
}
