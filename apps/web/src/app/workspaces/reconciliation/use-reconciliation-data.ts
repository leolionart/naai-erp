"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import { rowText, type JsonRow } from "@/components/banking/reconciliation-components";
import {
  createApiClient,
  DEFAULT_API_CONNECTION,
  loadApiToken,
  loadConnectionSettings,
  saveApiToken,
  saveConnectionSettings,
  type ApiConnectionSettingsV1,
} from "@/lib/api";
import {
  type AdjustmentDraft,
  type AllocationDraft,
  type Candidate,
  type LifecycleAction,
  candidateItems,
  currentAttempt,
  findTransactionReconciliation,
  mutationReconciliation,
} from "./reconciliation-queries";

export function useReconciliationData(transactionId: string) {
  const [connection, setConnection] = useState<ApiConnectionSettingsV1>(DEFAULT_API_CONNECTION);
  const [token, setToken] = useState("");
  const [transaction, setTransaction] = useState<JsonRow>();
  const [candidateRun, setCandidateRun] = useState<JsonRow>();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [reconciliation, setReconciliation] = useState<JsonRow>();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [allocations, setAllocations] = useState<Record<string, AllocationDraft>>({});
  const [adjustments, setAdjustments] = useState<AdjustmentDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("Tải giao dịch để bắt đầu đối soát.");
  const [confirmAction, setConfirmAction] = useState<LifecycleAction>();

  useEffect(() => {
    setConnection(loadConnectionSettings(window.localStorage));
    setToken(loadApiToken(window.sessionStorage));
  }, []);

  const client = useMemo(
    () => createApiClient({ connection: () => connection, token: () => token }),
    [connection, token],
  );
  const transactionState = rowText(transaction, "state");
  const reconciliationState = rowText(reconciliation, "state");
  const readOnly = reconciliationState === "reconciled" || transactionState === "reconciled";
  const attempt = currentAttempt(reconciliation);

  function persist() {
    setConnection(saveConnectionSettings(window.localStorage, connection));
    setToken(saveApiToken(window.sessionStorage, token));
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      persist();
      await work();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể hoàn tất yêu cầu.");
    } finally {
      setBusy(false);
    }
  }

  async function readReconciliation(id: string) {
    const detail = await client.data<JsonRow>(`banking/reconciliations/${encodeURIComponent(id)}`);
    setReconciliation(detail);
    return detail;
  }

  async function loadCore() {
    const currentTransaction = await client.data<JsonRow>(
      `banking/transactions/${encodeURIComponent(transactionId)}`,
    );
    setTransaction(currentTransaction);
    try {
      const candidatePayload = await client.data<JsonRow>(
        `banking/transactions/${encodeURIComponent(transactionId)}/candidates`,
      );
      setCandidateRun(candidatePayload);
      setCandidates(candidateItems(candidatePayload));
    } catch {
      setCandidateRun(undefined);
      setCandidates([]);
    }
    const reconciliationPage = await client.data<JsonRow>("banking/reconciliations");
    const current = findTransactionReconciliation(reconciliationPage, transactionId);
    if (current) await readReconciliation(rowText(current, "id", "reconciliationId"));
    else setReconciliation(undefined);
  }

  async function load() {
    await run(async () => {
      await loadCore();
      setNotice("Đã tải transaction, candidate và reconciliation hiện tại từ API.");
    });
  }

  async function suggest() {
    await run(async () => {
      const result = await client.data<JsonRow>(
        `banking/transactions/${encodeURIComponent(transactionId)}/suggest`,
        {
          method: "POST",
          body: {
            schemaVersion: 1,
          },
        },
      );
      setNotice(
        `Candidate run ${rowText(result, "candidateRunId") || "đã tạo"}; trạng thái ${rowText(result, "state") || "đã cập nhật"}.`,
      );
      await loadCore();
    });
  }

  function toggleCandidate(candidate: Candidate) {
    setSelectedIds((current) =>
      current.includes(candidate.id)
        ? current.filter((id) => id !== candidate.id)
        : [...current, candidate.id],
    );
    setAllocations((current) => ({
      ...current,
      [candidate.id]: current[candidate.id] ?? {
        targetAmountMinor: candidate.outstandingMinor,
        baseAmountMinor: candidate.outstandingMinor,
      },
    }));
  }

  function updateAllocation(candidateId: string, patch: Partial<AllocationDraft>) {
    setAllocations((current) => ({
      ...current,
      [candidateId]: { ...current[candidateId]!, ...patch },
    }));
  }

  async function match(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selected = candidates.filter((candidate) => selectedIds.includes(candidate.id));
    if (!selected.length) return setError("Chọn ít nhất một candidate để phân bổ.");
    await run(async () => {
      const result = await client.data<JsonRow>(
        `banking/transactions/${encodeURIComponent(transactionId)}/match`,
        {
          method: "POST",
          body: {
            schemaVersion: 1,
            baseAmountMinor: form.get("baseAmountMinor"),
            exchangeRateId: form.get("exchangeRateId") || undefined,
            manualOverride: form.get("manualOverride") === "true",
            overrideReason: form.get("overrideReason") || undefined,
            overrideReference: form.get("overrideReference") || undefined,
            allocations: selected.map((candidate) => ({
              targetType: candidate.targetType,
              targetId: candidate.targetId,
              targetAmountMinor: allocations[candidate.id]!.targetAmountMinor,
              targetCurrency: candidate.currency,
              baseAmountMinor: allocations[candidate.id]!.baseAmountMinor,
            })),
            adjustments: adjustments.map(({ id: _id, ...adjustment }) => adjustment),
          },
        },
      );
      const next = mutationReconciliation(result);
      setReconciliation(next);
      const id = rowText(next, "id");
      if (id) await readReconciliation(id);
      setTransaction(
        await client.data<JsonRow>(`banking/transactions/${encodeURIComponent(transactionId)}`),
      );
      setNotice(`Đã match vào reconciliation ${id || "mới"}.`);
    });
  }

  async function confirmLifecycle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmAction) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    await run(async () => {
      const result = await client.data<JsonRow>(
        `banking/transactions/${encodeURIComponent(transactionId)}/${confirmAction}`,
        {
          method: "POST",
          body: {
            schemaVersion: 1,
            reason,
          },
        },
      );
      const next = mutationReconciliation(result);
      setReconciliation(next);
      const id = rowText(next, "id");
      if (id) await readReconciliation(id);
      setTransaction(
        await client.data<JsonRow>(`banking/transactions/${encodeURIComponent(transactionId)}`),
      );
      setNotice(
        confirmAction === "reconcile"
          ? `Đã đối soát. Journal ${rowText(next.drilldown as JsonRow | undefined, "journalId") || "đã được API ghi nhận"}.`
          : `Đã hủy đối soát. Reversal journal ${rowText(next.drilldown as JsonRow | undefined, "reversalJournalId") || "đã được API ghi nhận"}.`,
      );
      setConfirmAction(undefined);
    });
  }

  return {
    transaction,
    candidateRun,
    candidates,
    reconciliation,
    selectedIds,
    allocations,
    adjustments,
    setAdjustments,
    busy,
    error,
    notice,
    confirmAction,
    setConfirmAction,
    transactionState,
    reconciliationState,
    readOnly,
    attempt,
    load,
    suggest,
    toggleCandidate,
    updateAllocation,
    match,
    confirmLifecycle,
  };
}
