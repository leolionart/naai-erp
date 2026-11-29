import type { InternalTransfer, InternalTransferAttempt } from "./internal-transfers-types.js";
import { commandReplay, event } from "./internal-transfers-audit.js";

export function authorizeUnmatchInternalTransfer(
  transfer: InternalTransfer,
  input: {
    actorId: string;
    actorRoles: readonly string[];
    reason: string;
    idempotencyKey: string;
    commandFingerprint: string;
    reversalJournalIds?: readonly string[];
  },
): InternalTransfer {
  if (commandReplay(transfer, "unmatch", input.idempotencyKey, input.commandFingerprint)) {
    return transfer;
  }
  const current = transfer.attempts.at(-1);
  if (!current || !["matched", "reconciled"].includes(current.state)) {
    throw new Error("Only matched or reconciled transfers can be unmatched");
  }
  if (!input.actorRoles.some((role) => ["owner", "finance_admin", "accountant"].includes(role))) {
    throw new Error("Authorized finance role is required to unmatch an internal transfer");
  }
  const reversals = input.reversalJournalIds ?? [];
  if (current.state === "reconciled" && reversals.length !== current.journalIds.length) {
    throw new Error("Reconciled internal transfer requires a reversal for every posted journal");
  }
  const attemptNumber = current.attemptNumber + 1;
  const next: InternalTransferAttempt = Object.freeze({
    ...current,
    attemptNumber,
    state: "unmatched",
    journalIds: current.journalIds,
    reversalJournalIds: Object.freeze([...reversals]),
  });
  return Object.freeze({
    ...transfer,
    attempts: Object.freeze([...transfer.attempts, next]),
    events: Object.freeze([
      ...transfer.events,
      event({ ...input, action: "unmatch", attemptNumber }),
    ]),
    version: transfer.version + 1,
  });
}
