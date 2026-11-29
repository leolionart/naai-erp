import type { InternalTransfer, TransferAuditEvent } from "./internal-transfers-types.js";
import { required } from "./internal-transfers-guards.js";

export function commandReplay(
  transfer: InternalTransfer,
  action: TransferAuditEvent["action"],
  idempotencyKey: string,
  fingerprint: string,
) {
  const event = transfer.events.find((item) => item.idempotencyKey === idempotencyKey);
  if (!event) return false;
  if (event.action !== action || event.commandFingerprint !== fingerprint) {
    throw new Error("Internal transfer idempotency conflict");
  }
  return true;
}

export function event(input: {
  action: TransferAuditEvent["action"];
  actorId: string;
  reason: string;
  idempotencyKey: string;
  commandFingerprint: string;
  attemptNumber: number;
}): TransferAuditEvent {
  return Object.freeze({
    action: input.action,
    actorId: required(input.actorId, "Transfer actor"),
    reason: required(input.reason, "Transfer reason"),
    idempotencyKey: required(input.idempotencyKey, "Transfer idempotency key"),
    commandFingerprint: required(input.commandFingerprint, "Transfer command fingerprint"),
    attemptNumber: input.attemptNumber,
  });
}
