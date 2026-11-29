import { type FormEvent, useEffect, useMemo, useState } from "react";
import type {
  InternalTransferContract,
  InternalTransferMutationResult,
  MatchInternalTransferRequest,
  TransferCandidateContract,
  TransferCandidateListContract,
  UnmatchInternalTransferRequest,
} from "@naai-erp/contracts";
import {
  createApiClient,
  currentInternalTransferAttempt,
  DEFAULT_API_CONNECTION,
  internalTransferApi,
  loadApiToken,
  loadConnectionSettings,
  type ApiConnectionSettingsV1,
} from "@/lib/api";
import {
  internalTransferCandidates,
  internalTransferDetail,
  mutationTransfer,
} from "./internal-transfer-payloads";

export function useInternalTransfer(transferId: string) {
  const [connection, setConnection] = useState<ApiConnectionSettingsV1>(DEFAULT_API_CONNECTION);
  const [token, setToken] = useState("");
  const [transfer, setTransfer] = useState<InternalTransferContract>();
  const [candidates, setCandidates] = useState<TransferCandidateContract[]>([]);
  const [selected, setSelected] = useState<TransferCandidateContract>();
  const [candidateSheet, setCandidateSheet] = useState(false);
  const [pairDialog, setPairDialog] = useState(false);
  const [unmatchDialog, setUnmatchDialog] = useState(false);
  const [unmatchReason, setUnmatchReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    "Tải chi tiết transfer để xem hai chiều và journal readback.",
  );

  useEffect(() => {
    setConnection(loadConnectionSettings(window.localStorage));
    setToken(loadApiToken(window.sessionStorage));
  }, []);
  const client = useMemo(
    () => createApiClient({ connection: () => connection, token: () => token }),
    [connection, token],
  );
  const attempt = currentInternalTransferAttempt(transfer);
  const source = attempt?.source;
  const destination = attempt?.destination;
  const fee = attempt?.fee;
  const state = transfer?.state ?? "";
  const locked = ["matched", "reconciled"].includes(state);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể hoàn tất thao tác.");
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    await run(async () => {
      const nextTransfer = await client.data<InternalTransferContract>(
        internalTransferApi.detail(transferId),
      );
      const pendingAttempt = currentInternalTransferAttempt(nextTransfer);
      const pendingTransactionId =
        pendingAttempt?.source?.transactionId ?? pendingAttempt?.destination?.transactionId;
      const candidatePayload = pendingTransactionId
        ? await client.data<TransferCandidateListContract>(
            internalTransferApi.candidates(pendingTransactionId),
          )
        : {
            transactionId: "",
            policyVersion: 0,
            thresholdBps: 0,
            outcome: "none" as const,
            items: [],
          };
      setTransfer(internalTransferDetail(nextTransfer));
      setCandidates(internalTransferCandidates(candidatePayload));
      setNotice("Đã tải transfer, candidate và journal IDs từ API.");
    });
  }

  async function pair(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    await run(async () => {
      if (!transfer) return;
      const body: MatchInternalTransferRequest = {
        schemaVersion: 1,
        counterpartTransactionId: selected.transactionId,
        expectedResourceVersion: transfer.resourceVersion,
        reason,
      };
      const result = await client.data<InternalTransferMutationResult>(
        internalTransferApi.match(transferId),
        {
          method: "POST",
          body,
        },
      );
      setTransfer(mutationTransfer(result));
      setPairDialog(false);
      setCandidateSheet(false);
      setNotice("Đã ghép hai chiều transfer. Principal và fee vẫn tách biệt trong API readback.");
    });
  }

  async function unmatch() {
    if (!unmatchReason.trim()) return;
    await run(async () => {
      if (!transfer) return;
      const body: UnmatchInternalTransferRequest = {
        schemaVersion: 1,
        expectedResourceVersion: transfer.resourceVersion,
        reason: unmatchReason.trim(),
      };
      const result = await client.data<InternalTransferMutationResult>(
        internalTransferApi.unmatch(transferId),
        {
          method: "POST",
          body,
        },
      );
      setTransfer(mutationTransfer(result));
      setUnmatchDialog(false);
      setUnmatchReason("");
      setNotice("Đã hủy ghép có audit; raw bank transactions vẫn được bảo toàn.");
    });
  }

  return {
    transfer,
    candidates,
    selected,
    setSelected,
    candidateSheet,
    setCandidateSheet,
    pairDialog,
    setPairDialog,
    unmatchDialog,
    setUnmatchDialog,
    unmatchReason,
    setUnmatchReason,
    busy,
    error,
    notice,
    load,
    pair,
    unmatch,
    attempt,
    source,
    destination,
    fee,
    state,
    locked,
  };
}
