import type {
  OwnedTransferTransaction,
  TransferCandidateDecision,
  TransferCandidatePolicy,
  TransferCandidateScore,
} from "./internal-transfers-types.js";
import { absolute, isoDate } from "./internal-transfers-guards.js";

function normalizeText(value?: string) {
  return value?.normalize("NFKC").trim().replace(/\s+/g, " ").toUpperCase() ?? "";
}

function checkedCandidatePolicy(policy: TransferCandidatePolicy) {
  if (!Number.isInteger(policy.version) || policy.version < 1)
    throw new Error("Policy version invalid");
  if (!Number.isInteger(policy.dateToleranceDays) || policy.dateToleranceDays < 0) {
    throw new Error("Date tolerance invalid");
  }
  const weights = Object.values(policy.weights);
  if (weights.some((value) => !Number.isInteger(value) || value < 0)) {
    throw new Error("Transfer candidate weights must be integer basis points");
  }
  if (weights.reduce((sum, value) => sum + value, 0) !== 10_000) {
    throw new Error("Transfer candidate weights must total 10000 basis points");
  }
  if (
    !Number.isInteger(policy.autoMatchThresholdBps) ||
    policy.autoMatchThresholdBps < 0 ||
    policy.autoMatchThresholdBps > 10_000
  ) {
    throw new Error("Transfer threshold must be integer basis points");
  }
  return policy;
}

export function scoreTransferCandidate(
  transaction: OwnedTransferTransaction,
  candidate: OwnedTransferTransaction,
  principalAmountMinor: bigint,
  policyInput: TransferCandidatePolicy,
): TransferCandidateScore {
  const policy = checkedCandidatePolicy(policyInput);
  isoDate(transaction.bookingDate, "Transfer booking date");
  isoDate(candidate.bookingDate, "Candidate booking date");
  const reasons: string[] = [];
  if (transaction.id === candidate.id) reasons.push("same_transaction");
  if (transaction.financialAccountId === candidate.financialAccountId) reasons.push("same_account");
  if (transaction.amountMinor > 0n === candidate.amountMinor > 0n) reasons.push("same_direction");
  if (transaction.currency !== candidate.currency) reasons.push("currency_mismatch");
  if (principalAmountMinor <= 0n) reasons.push("invalid_principal");
  const amountMatch = absolute(candidate.amountMinor) === principalAmountMinor;
  if (!amountMatch) reasons.push("principal_mismatch");
  const eligible = reasons.length === 0;
  const days = Math.floor(
    Math.abs(
      Date.parse(`${transaction.bookingDate}T00:00:00Z`) -
        Date.parse(`${candidate.bookingDate}T00:00:00Z`),
    ) / 86_400_000,
  );
  const amountBps = amountMatch ? policy.weights.amount : 0;
  const dateBps =
    days > policy.dateToleranceDays
      ? 0
      : policy.dateToleranceDays === 0
        ? policy.weights.date
        : Math.floor(
            (policy.weights.date * (policy.dateToleranceDays + 1 - days)) /
              (policy.dateToleranceDays + 1),
          );
  const leftReference = normalizeText(transaction.reference);
  const rightReference = normalizeText(candidate.reference);
  const referenceBps =
    leftReference &&
    rightReference &&
    (leftReference.includes(rightReference) || rightReference.includes(leftReference))
      ? policy.weights.reference
      : 0;
  const currencyBps = transaction.currency === candidate.currency ? policy.weights.currency : 0;
  const ownAccountBps =
    transaction.financialAccountId !== candidate.financialAccountId ? policy.weights.ownAccount : 0;
  return Object.freeze({
    candidateTransactionId: candidate.id,
    eligible,
    totalBps: eligible ? amountBps + dateBps + referenceBps + currencyBps + ownAccountBps : 0,
    factors: Object.freeze({ amountBps, dateBps, referenceBps, currencyBps, ownAccountBps }),
    reasons: Object.freeze(reasons),
  });
}

export function decideTransferCandidate(
  transaction: OwnedTransferTransaction,
  candidates: readonly OwnedTransferTransaction[],
  principalAmountMinor: bigint,
  policy: TransferCandidatePolicy,
): TransferCandidateDecision {
  const scores = Object.freeze(
    candidates
      .map((candidate) =>
        scoreTransferCandidate(transaction, candidate, principalAmountMinor, policy),
      )
      .sort(
        (a, b) =>
          b.totalBps - a.totalBps ||
          a.candidateTransactionId.localeCompare(b.candidateTransactionId),
      ),
  );
  const above = scores.filter(
    (score) => score.eligible && score.totalBps >= policy.autoMatchThresholdBps,
  );
  if (above.length === 1) {
    return Object.freeze({
      outcome: "unique",
      candidateTransactionId: above[0]!.candidateTransactionId,
      scores,
    });
  }
  return Object.freeze({ outcome: above.length > 1 ? "ambiguous" : "none", scores });
}
