import { rowText, type JsonRow } from "@/components/banking/reconciliation-components";

export type Candidate = JsonRow & {
  id: string;
  rank: number;
  targetType: "commercial_document" | "expense";
  targetId: string;
  currency: string;
  outstandingMinor: string;
  confidenceBps: number;
  factors: Record<string, number>;
  status: string;
};

export type AllocationDraft = Readonly<{
  targetAmountMinor: string;
  baseAmountMinor: string;
}>;

export type AdjustmentDraft = Readonly<{
  id: string;
  kind: "bank_fee" | "fx_gain" | "fx_loss" | "suspense";
  accountCode: string;
  side: "debit" | "credit";
  baseAmountMinor: string;
  description: string;
}>;

export type LifecycleAction = "reconcile" | "unreconcile";

export function candidateItems(payload: unknown): Candidate[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as JsonRow;
  const items = record.items;
  return Array.isArray(items) ? (items as Candidate[]) : [];
}

export function findTransactionReconciliation(payload: unknown, transactionId: string) {
  const data = payload && typeof payload === "object" ? (payload as JsonRow) : {};
  const items = Array.isArray(data.items) ? (data.items as JsonRow[]) : [];
  return items.find((item) => rowText(item, "bankTransactionId") === transactionId);
}

export function mutationReconciliation(result: JsonRow): JsonRow {
  return (result.reconciliation as JsonRow | undefined) ?? result;
}

export function currentAttempt(reconciliation?: JsonRow): JsonRow | undefined {
  const attempts = Array.isArray(reconciliation?.attempts)
    ? (reconciliation.attempts as JsonRow[])
    : [];
  const currentNumber = Number(rowText(reconciliation, "currentAttemptNumber"));
  return attempts.find((attempt) => Number(rowText(attempt, "attemptNumber")) === currentNumber);
}
