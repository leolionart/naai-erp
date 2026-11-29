import { useState } from "react";
import { toast } from "sonner";
import type { useAuthenticatedApiClient } from "@/lib/api";
import { formatApiErrorMessage } from "@/lib/api";
import type { WorkflowCreateCapabilities } from "../solopreneur-create-policy";
import { canRecordInOneClick, formatRecordActionError } from "../focused-record-actions";
import type { buildReclassifyFundingOptions } from "../focused-record-cost-mode";
import {
  findFundingOption,
  fundingLabel,
  fundingTarget,
  sourceEndpoint,
  sourceKind,
  text,
  type Row,
} from "../focused-record-shared";

type ApiClient = ReturnType<typeof useAuthenticatedApiClient>["client"];

export function useFocusedRecordQuickActions({
  client,
  current,
  load,
  setActionError,
  setLoadError,
  workflowCapabilities,
  reclassifyFundingOptions,
}: {
  client: ApiClient;
  current: { singular: string };
  load: () => Promise<void>;
  setActionError: (message: string) => void;
  setLoadError: (message: string) => void;
  workflowCapabilities: WorkflowCreateCapabilities | undefined;
  reclassifyFundingOptions: ReturnType<typeof buildReclassifyFundingOptions>;
}) {
  const [quickRecord, setQuickRecord] = useState<Row>();
  const [deleteInvoiceOpen, setDeleteInvoiceOpen] = useState(false);
  const [deleteInvoiceReason, setDeleteInvoiceReason] = useState("");
  const [reclassifyOpen, setReclassifyOpen] = useState(false);
  const [reclassifyReason, setReclassifyReason] = useState("");
  const [reclassifyTargetAccount, setReclassifyTargetAccount] = useState("111-CASH");
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickBusy, setQuickBusy] = useState(false);
  const canDeleteQuickPurchaseInvoice =
    quickRecord !== undefined &&
    sourceKind(quickRecord) === "documents" &&
    text(quickRecord, "type") === "purchase_invoice" &&
    text(quickRecord, "state") === "draft" &&
    !text(quickRecord, "journalId");
  const canOneClickRecordQuick =
    quickRecord !== undefined &&
    canRecordInOneClick(sourceKind(quickRecord), quickRecord, workflowCapabilities);
  const canReclassifyFunding =
    quickRecord !== undefined &&
    (sourceKind(quickRecord) === "expenses" ||
      (sourceKind(quickRecord) === "documents" &&
        text(quickRecord, "type") === "purchase_invoice")) &&
    ["posted", "issued", "partially_paid", "paid"].includes(text(quickRecord, "state"));

  async function openQuickView(row: Row) {
    const id = text(row, "id");
    setActionError("");
    setQuickRecord(row);
    setQuickLoading(true);
    try {
      const source = sourceKind(row);
      const detail: Row = {
        ...(await client.data<Row>(`${sourceEndpoint(source)}/${encodeURIComponent(id)}`)),
        __sourceKind: source,
        __invoicePresence: row.__invoicePresence,
        __revenueAxis: row.__revenueAxis,
      };
      setQuickRecord(detail);
    } catch (cause) {
      setLoadError(formatApiErrorMessage(cause, `Không thể tải ${current.singular}.`));
    } finally {
      setQuickLoading(false);
    }
  }
  async function updateQuickRecord(body: Row) {
    if (!quickRecord) return;
    const id = text(quickRecord, "id");
    setQuickBusy(true);
    setActionError("");
    try {
      const source = sourceKind(quickRecord);
      if (source === "recognition") return;
      const state = text(quickRecord, "state");
      const isPostedCorrection =
        (source === "expenses" && state === "posted") ||
        (source === "documents" && ["issued", "posted", "partially_paid", "paid"].includes(state));
      const updated = await client.data<Row>(
        `${sourceEndpoint(source)}/${encodeURIComponent(id)}${isPostedCorrection ? "/metadata" : ""}`,
        {
          method: "PATCH",
          expectedVersion: text(quickRecord, "resourceVersion", "version"),
          ...(isPostedCorrection
            ? { idempotencyKey: `metadata-correction-${id}-${crypto.randomUUID()}` }
            : {}),
          body,
        },
      );
      setQuickRecord({ ...quickRecord, ...body, ...updated });
      await openQuickView({ ...quickRecord, ...body, ...updated });
      await load();
    } catch (cause) {
      setActionError(formatApiErrorMessage(cause, `Không thể sửa ${current.singular}.`));
    } finally {
      setQuickBusy(false);
    }
  }

  async function recordQuickDraft(recordReason: string) {
    if (!quickRecord || !canOneClickRecordQuick) return;
    const id = text(quickRecord, "id");
    const source = sourceKind(quickRecord);
    if (source === "recognition") return;
    setQuickBusy(true);
    setActionError("");
    try {
      await client.data(`${sourceEndpoint(source)}/${encodeURIComponent(id)}/record`, {
        method: "POST",
        idempotencyKey: `record-${source}-${id}-${crypto.randomUUID()}`,
        body: { reason: recordReason },
      });
      toast.success("Đã ghi sổ thành công.");
      setQuickRecord(undefined);
      await load();
    } catch (cause) {
      const message = formatRecordActionError(cause);
      setActionError(message);
      toast.error(message);
    } finally {
      setQuickBusy(false);
    }
  }

  async function deleteQuickPurchaseInvoice() {
    if (!quickRecord || !canDeleteQuickPurchaseInvoice || !deleteInvoiceReason.trim()) return;
    const id = text(quickRecord, "id");
    setQuickBusy(true);
    setActionError("");
    try {
      await client.data(`commercial-documents/${encodeURIComponent(id)}`, {
        method: "DELETE",
        expectedVersion: text(quickRecord, "resourceVersion", "version"),
        idempotencyKey: `discard-purchase-invoice-${id}-${crypto.randomUUID()}`,
        body: { reason: deleteInvoiceReason.trim() },
      });
      setDeleteInvoiceOpen(false);
      setDeleteInvoiceReason("");
      setQuickRecord(undefined);
      await load();
      toast.success("Đã xóa hóa đơn mua vào bản nháp.");
    } catch (cause) {
      const message = formatApiErrorMessage(cause, "Không thể xóa hóa đơn mua vào bản nháp.");
      setActionError(message);
      toast.error(message);
    } finally {
      setQuickBusy(false);
    }
  }

  async function reclassifyFunding() {
    if (
      !quickRecord ||
      !canReclassifyFunding ||
      !reclassifyReason.trim() ||
      !reclassifyTargetAccount
    )
      return;
    const id = text(quickRecord, "id");
    const source = sourceKind(quickRecord);
    const targetOption = findFundingOption(reclassifyTargetAccount, reclassifyFundingOptions);
    const targetLedgerCode = targetOption?.code ?? reclassifyTargetAccount;
    setQuickBusy(true);
    setActionError("");
    try {
      // The server rebuilds the replacement from the stored record, so only the target is sent.
      const endpoint =
        source === "expenses"
          ? `expenses/${encodeURIComponent(id)}/reclassify-funding`
          : `commercial-documents/${encodeURIComponent(id)}/reclassify-funding`;
      const requestBody =
        source === "expenses"
          ? {
              ...fundingTarget(reclassifyTargetAccount, reclassifyFundingOptions),
              reason: reclassifyReason.trim(),
            }
          : { targetControlAccountCode: targetLedgerCode, reason: reclassifyReason.trim() };
      const result = await client.data<Row>(endpoint, {
        method: "POST",
        expectedVersion: text(quickRecord, "resourceVersion", "version"),
        idempotencyKey: `funding-reclassify-${id}-${crypto.randomUUID()}`,
        body: requestBody,
      });
      setReclassifyOpen(false);
      setReclassifyReason("");
      await load();
      if (result?.replacementExpenseId || result?.replacementDocumentId) {
        toast.success(
          `Đã đảo bút toán cũ và tạo bản thay thế với nguồn ${fundingLabel(reclassifyTargetAccount, reclassifyFundingOptions)}.`,
        );
      }
      setQuickRecord(undefined);
    } catch (cause) {
      const message = formatApiErrorMessage(cause, "Không thể đổi nguồn thanh toán.");
      setActionError(message);
      toast.error(message);
    } finally {
      setQuickBusy(false);
    }
  }

  return {
    quickRecord,
    setQuickRecord,
    deleteInvoiceOpen,
    setDeleteInvoiceOpen,
    deleteInvoiceReason,
    setDeleteInvoiceReason,
    reclassifyOpen,
    setReclassifyOpen,
    reclassifyReason,
    setReclassifyReason,
    reclassifyTargetAccount,
    setReclassifyTargetAccount,
    quickLoading,
    quickBusy,
    canDeleteQuickPurchaseInvoice,
    canOneClickRecordQuick,
    canReclassifyFunding,
    openQuickView,
    updateQuickRecord,
    recordQuickDraft,
    deleteQuickPurchaseInvoice,
    reclassifyFunding,
  };
}

export type FocusedRecordQuickActions = ReturnType<typeof useFocusedRecordQuickActions>;
