import type {
  InternalTransfer,
  InternalTransferAttempt,
  OwnedTransferTransaction,
} from "./internal-transfers-types.js";
import { createLeg, validatePair } from "./internal-transfers-guards.js";
import { commandReplay, event } from "./internal-transfers-audit.js";

export function matchInternalTransfer(
  transfer: InternalTransfer,
  input: {
    counterpart: OwnedTransferTransaction;
    actorId: string;
    reason: string;
    idempotencyKey: string;
    commandFingerprint: string;
  },
): InternalTransfer {
  if (commandReplay(transfer, "match", input.idempotencyKey, input.commandFingerprint)) {
    return transfer;
  }
  const current = transfer.attempts.at(-1);
  if (!current || !["pending_counterpart", "unmatched"].includes(current.state)) {
    throw new Error("Internal transfer is not waiting for a counterpart");
  }
  const fee = current.fee;
  const embeddedFeeMinor = fee?.mode === "embedded" ? fee.amountMinor : 0n;
  const source =
    current.source ??
    createLeg({
      role: "source",
      transaction: input.counterpart,
      principalAmountMinor: transfer.principalAmountMinor,
      baseAmountMinor: transfer.basePrincipalAmountMinor,
      embeddedFeeMinor,
    });
  const destination =
    current.destination ??
    createLeg({
      role: "destination",
      transaction: input.counterpart,
      principalAmountMinor: transfer.principalAmountMinor,
      baseAmountMinor: transfer.basePrincipalAmountMinor,
      embeddedFeeMinor: 0n,
    });
  validatePair(source, destination, transfer.currency);
  const attemptNumber = current.attemptNumber + 1;
  const next: InternalTransferAttempt = Object.freeze({
    attemptNumber,
    state: "matched",
    source,
    destination,
    ...(fee ? { fee } : {}),
    postingMode: current.journalIds.length ? "transit" : current.postingMode,
    transitAccountId: current.transitAccountId,
    journalIds: current.journalIds,
    reversalJournalIds: Object.freeze([]),
  });
  return Object.freeze({
    ...transfer,
    attempts: Object.freeze([...transfer.attempts, next]),
    events: Object.freeze([
      ...transfer.events,
      event({ ...input, action: "match", attemptNumber }),
    ]),
    version: transfer.version + 1,
  });
}

export function recordInternalTransferPosting(
  transfer: InternalTransfer,
  input: {
    journalIds: readonly string[];
    actorId: string;
    reason: string;
    idempotencyKey: string;
    commandFingerprint: string;
  },
): InternalTransfer {
  if (commandReplay(transfer, "post", input.idempotencyKey, input.commandFingerprint))
    return transfer;
  const current = transfer.attempts.at(-1);
  if (!current || !["pending_counterpart", "matched"].includes(current.state)) {
    throw new Error("Internal transfer cannot post from its current state");
  }
  if (!input.journalIds.length || input.journalIds.some((id) => !id.trim())) {
    throw new Error("Internal transfer posting requires journal IDs");
  }
  const next = Object.freeze({
    ...current,
    state: current.source && current.destination ? ("reconciled" as const) : current.state,
    journalIds: Object.freeze([...new Set([...current.journalIds, ...input.journalIds])]),
  });
  return Object.freeze({
    ...transfer,
    attempts: Object.freeze([...transfer.attempts.slice(0, -1), next]),
    events: Object.freeze([
      ...transfer.events,
      event({ ...input, action: "post", attemptNumber: current.attemptNumber }),
    ]),
    version: transfer.version + 1,
  });
}
