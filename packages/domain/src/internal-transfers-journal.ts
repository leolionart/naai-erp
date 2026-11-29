import type {
  InternalTransfer,
  TransferJournalDraft,
  TransferJournalLine,
} from "./internal-transfers-types.js";

function balanced(lines: readonly TransferJournalLine[]) {
  const debit = lines.reduce((sum, line) => sum + (line.debitMinor ?? 0n), 0n);
  const credit = lines.reduce((sum, line) => sum + (line.creditMinor ?? 0n), 0n);
  if (debit !== credit) throw new Error("Internal transfer journal must balance exactly");
  for (const line of lines) {
    if (line.accountRole !== "fee_expense" && !["bank", "transit"].includes(line.accountRole)) {
      throw new Error("Internal transfer principal cannot use a P&L account");
    }
  }
  return Object.freeze(lines);
}

export function buildInternalTransferJournalPlan(
  transfer: InternalTransfer,
): readonly TransferJournalDraft[] {
  const attempt = transfer.attempts.at(-1);
  if (!attempt) throw new Error("Internal transfer attempt is required");
  const source = attempt.source;
  const destination = attempt.destination;
  const fee = attempt.fee;
  const embeddedFeeBase = fee?.mode === "embedded" ? fee.baseAmountMinor : 0n;
  const drafts: TransferJournalDraft[] = [];
  if (source && destination && attempt.postingMode === "direct" && !attempt.journalIds.length) {
    drafts.push(
      Object.freeze({
        id: "direct-transfer",
        purpose: "direct_transfer" as const,
        lines: balanced([
          Object.freeze({
            id: "destination-bank",
            accountId: destination.transaction.ledgerAccountId,
            accountRole: "bank" as const,
            debitMinor: destination.baseAmountMinor,
          }),
          ...(fee?.mode === "embedded"
            ? [
                Object.freeze({
                  id: "bank-fee",
                  accountId: fee.expenseAccountId,
                  accountRole: "fee_expense" as const,
                  debitMinor: fee.baseAmountMinor,
                }),
              ]
            : []),
          Object.freeze({
            id: "source-bank",
            accountId: source.transaction.ledgerAccountId,
            accountRole: "bank" as const,
            creditMinor: source.baseAmountMinor + embeddedFeeBase,
          }),
        ]),
      }),
    );
  } else {
    if (source && !source.journalId && !attempt.journalIds.length) {
      drafts.push(
        Object.freeze({
          id: "source-to-transit",
          purpose: "source_to_transit" as const,
          lines: balanced([
            Object.freeze({
              id: "transit-debit",
              accountId: attempt.transitAccountId,
              accountRole: "transit" as const,
              debitMinor: source.baseAmountMinor,
            }),
            ...(fee?.mode === "embedded"
              ? [
                  Object.freeze({
                    id: "bank-fee",
                    accountId: fee.expenseAccountId,
                    accountRole: "fee_expense" as const,
                    debitMinor: fee.baseAmountMinor,
                  }),
                ]
              : []),
            Object.freeze({
              id: "source-bank",
              accountId: source.transaction.ledgerAccountId,
              accountRole: "bank" as const,
              creditMinor: source.baseAmountMinor + embeddedFeeBase,
            }),
          ]),
        }),
      );
    }
    if (destination && !destination.journalId) {
      drafts.push(
        Object.freeze({
          id: "transit-to-destination",
          purpose: "transit_to_destination" as const,
          lines: balanced([
            Object.freeze({
              id: "destination-bank",
              accountId: destination.transaction.ledgerAccountId,
              accountRole: "bank" as const,
              debitMinor: destination.baseAmountMinor,
            }),
            Object.freeze({
              id: "transit-credit",
              accountId: attempt.transitAccountId,
              accountRole: "transit" as const,
              creditMinor: destination.baseAmountMinor,
            }),
          ]),
        }),
      );
    }
  }
  if (fee?.mode === "separate_transaction" && !fee.journalId) {
    if (!source) throw new Error("Separate transfer fee requires the source account");
    drafts.push(
      Object.freeze({
        id: "separate-fee",
        purpose: "separate_fee" as const,
        lines: balanced([
          Object.freeze({
            id: "fee-expense",
            accountId: fee.expenseAccountId,
            accountRole: "fee_expense" as const,
            debitMinor: fee.baseAmountMinor,
          }),
          Object.freeze({
            id: "fee-bank",
            accountId: fee.transaction!.ledgerAccountId,
            accountRole: "bank" as const,
            creditMinor: fee.baseAmountMinor,
          }),
        ]),
      }),
    );
  }
  return Object.freeze(drafts);
}
