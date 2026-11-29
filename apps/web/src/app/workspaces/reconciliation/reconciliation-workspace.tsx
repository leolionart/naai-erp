"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import {
  ReconciliationControlTotals,
  ReconciliationJournalPreview,
} from "@/components/banking/reconciliation-components";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ReconciliationCandidatesCard } from "./reconciliation-candidates-card";
import { ReconciliationDrillDown } from "./reconciliation-drilldown-card";
import { LifecycleDialog } from "./reconciliation-lifecycle-dialog";
import { ReconciliationMatchFormCard } from "./reconciliation-match-form-card";
import { ReconciliationTransactionCard } from "./reconciliation-transaction-card";
import { useReconciliationData } from "./use-reconciliation-data";

export function ReconciliationWorkspace({ transactionId }: Readonly<{ transactionId: string }>) {
  const {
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
  } = useReconciliationData(transactionId);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" asChild>
          <Link href="/banking">
            <ArrowLeftIcon data-icon="inline-start" />
            Về Tài khoản &amp; Giao dịch
          </Link>
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể hoàn tất đối soát</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <ReconciliationTransactionCard
        transactionId={transactionId}
        transaction={transaction}
        transactionState={transactionState}
        reconciliationState={reconciliationState}
        readOnly={readOnly}
        busy={busy}
        onLoad={() => void load()}
        onSuggest={() => void suggest()}
        onConfirmAction={setConfirmAction}
      />

      {readOnly ? (
        <Alert>
          <AlertTitle>Reconciliation đã khóa</AlertTitle>
          <AlertDescription>
            Allocation, fee và FX chỉ đọc. Muốn rematch phải hủy đối soát với quyền phù hợp và lý do
            audit.
          </AlertDescription>
        </Alert>
      ) : null}

      <ReconciliationCandidatesCard
        candidateRun={candidateRun}
        candidates={candidates}
        selectedIds={selectedIds}
        readOnly={readOnly}
        loading={busy && !transaction}
        onToggleCandidate={toggleCandidate}
      />

      <ReconciliationMatchFormCard
        transaction={transaction}
        candidates={candidates}
        selectedIds={selectedIds}
        allocations={allocations}
        adjustments={adjustments}
        readOnly={readOnly}
        busy={busy}
        onUpdateAllocation={updateAllocation}
        onAdjustmentsChange={setAdjustments}
        onSubmit={(event) => void match(event)}
      />

      <ReconciliationControlTotals detail={attempt} />
      <ReconciliationJournalPreview detail={{ ...attempt, ...(reconciliation ?? {}) }} />
      <ReconciliationDrillDown detail={reconciliation} attempt={attempt} />

      <LifecycleDialog
        action={confirmAction}
        busy={busy}
        onClose={() => setConfirmAction(undefined)}
        onSubmit={(event) => void confirmLifecycle(event)}
      />
    </div>
  );
}
