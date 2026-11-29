"use client";

import { RecordVoidControl } from "../focused-record-void-control";
import { DraftReasonsAlert } from "../draft-reasons-banner";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DocumentForm,
  ExpenseForm,
  getFundingSourceLabel,
} from "@/components/forms/document-expense-forms";
import { QuickViewOneClickRecordBar } from "../focused-record-action-bar";
import { FocusedRecordErrorAlert } from "../focused-record-alerts";
import { RecognitionQuickViewSummary } from "../focused-record-quick-view-dialogs";
import {
  fundingCode,
  fundingOptionValue,
  isCurrentFunding,
  money,
  human,
  sourceKind,
  text,
  type Kind,
  type Row,
} from "../focused-record-shared";
import type { buildReclassifyFundingOptions } from "../focused-record-cost-mode";
import type { FocusedRecordQuickActions } from "./use-focused-record-quick-actions";

export function FocusedRecordQuickViewDialog({
  kind,
  current,
  quick,
  actionError,
  setActionError,
  load,
  clients,
  payees,
  parties,
  employees,
  freelancers,
  projects,
  reclassifyFundingOptions,
}: {
  kind: Kind;
  current: { singular: string };
  quick: FocusedRecordQuickActions;
  actionError: string;
  setActionError: (message: string) => void;
  load: () => Promise<void>;
  clients: Row[];
  payees: Row[];
  parties: Row[];
  employees: Row[];
  freelancers: Row[];
  projects: Row[];
  reclassifyFundingOptions: ReturnType<typeof buildReclassifyFundingOptions>;
}) {
  const {
    quickRecord,
    setQuickRecord,
    deleteInvoiceOpen,
    setDeleteInvoiceOpen,
    reclassifyOpen,
    setReclassifyOpen,
    setReclassifyTargetAccount,
    quickLoading,
    quickBusy,
    canDeleteQuickPurchaseInvoice,
    canOneClickRecordQuick,
    canReclassifyFunding,
    updateQuickRecord,
    recordQuickDraft,
  } = quick;
  return (
    <Dialog
      open={Boolean(quickRecord)}
      onOpenChange={(open) => {
        if (!open) {
          setQuickRecord(undefined);
          setActionError("");
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Chi tiết & Chỉnh sửa {current.singular}</DialogTitle>
          <DialogDescription>
            Xem toàn bộ thông tin chứng từ và cập nhật trực tiếp tại đây nếu dữ liệu ghi nhận chưa
            chính xác.
          </DialogDescription>
        </DialogHeader>
        {!deleteInvoiceOpen && !reclassifyOpen ? (
          <FocusedRecordErrorAlert kind="action" message={actionError} />
        ) : null}
        {quickLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : quickRecord ? (
          <div className="grid gap-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardDescription>
                    {sourceKind(quickRecord) === "documents"
                      ? "Số hóa đơn"
                      : sourceKind(quickRecord) === "recognition"
                        ? "Mã ghi nhận doanh thu"
                        : "Ngày chi phí"}
                  </CardDescription>
                  <CardTitle>
                    {text(
                      quickRecord,
                      sourceKind(quickRecord) === "documents"
                        ? "documentNumber"
                        : sourceKind(quickRecord) === "recognition"
                          ? "id"
                          : "expenseDate",
                    ) || text(quickRecord, "id")}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Tổng tiền</CardDescription>
                  <CardTitle>{money(text(quickRecord, "grossMinor", "amountMinor"))}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Trạng thái</CardDescription>
                  <CardTitle>
                    <Badge variant="outline">{human(text(quickRecord, "state"))}</Badge>
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>
            <DraftReasonsAlert record={quickRecord} />
            {sourceKind(quickRecord) !== "recognition" &&
            (kind === "expenses" || text(quickRecord, "type") === "purchase_invoice") ? (
              <Card>
                <CardHeader>
                  <CardDescription>Nguồn thanh toán</CardDescription>
                  <CardTitle>{getFundingSourceLabel(fundingCode(quickRecord))}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  TK 111/112 là tiền công ty và làm giảm số dư quỹ. TK 3388 là chủ doanh nghiệp chi
                  hộ, ghi nhận khoản phải trả chủ sở hữu và không làm giảm tiền mặt hay ngân hàng
                  công ty.
                </CardContent>
              </Card>
            ) : null}
            {canOneClickRecordQuick ? (
              <QuickViewOneClickRecordBar
                busy={quickBusy}
                onRecord={(recordReason) => void recordQuickDraft(recordReason)}
              />
            ) : null}
            {canReclassifyFunding ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const alternative =
                      reclassifyFundingOptions.find(
                        (option) => !isCurrentFunding(option, quickRecord),
                      ) ?? reclassifyFundingOptions[0];
                    setReclassifyTargetAccount(alternative ? fundingOptionValue(alternative) : "");
                    setReclassifyOpen(true);
                  }}
                >
                  Đổi nguồn thanh toán
                </Button>
              </div>
            ) : null}
            {sourceKind(quickRecord) !== "recognition" ? (
              <>
                {sourceKind(quickRecord) === "documents" ? (
                  <div className="grid gap-4">
                    <DocumentForm
                      key={`quick-document-${text(quickRecord, "id")}-${text(quickRecord, "resourceVersion", "version")}`}
                      busy={quickBusy}
                      initial={quickRecord}
                      parties={text(quickRecord, "type") === "purchase_invoice" ? payees : clients}
                      purchaseParties={payees}
                      projects={projects}
                      metadataOnly={["issued", "posted", "partially_paid", "paid"].includes(
                        text(quickRecord, "state"),
                      )}
                      submitLabel="Cập nhật thông tin hóa đơn"
                      onSubmit={(body: Row) => void updateQuickRecord(body)}
                    />
                    {canDeleteQuickPurchaseInvoice ? (
                      <div className="flex justify-end border-t pt-4">
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={quickBusy}
                          onClick={() => setDeleteInvoiceOpen(true)}
                        >
                          <Trash2 data-icon="inline-start" />
                          Xóa hóa đơn nháp
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <ExpenseForm
                    key={`quick-expense-${text(quickRecord, "id")}-${text(quickRecord, "resourceVersion", "version")}`}
                    busy={quickBusy}
                    initial={quickRecord}
                    parties={parties}
                    payees={payees}
                    employees={employees}
                    freelancers={freelancers}
                    projects={projects}
                    metadataOnly={text(quickRecord, "state") === "posted"}
                    submitLabel={
                      text(quickRecord, "state") === "posted"
                        ? "Lưu thay đổi"
                        : "Cập nhật thông tin chi phí"
                    }
                    onSubmit={(body: Row) => void updateQuickRecord(body)}
                  />
                )}
              </>
            ) : (
              <RecognitionQuickViewSummary recordId={text(quickRecord, "id")} />
            )}
            {canDeleteQuickPurchaseInvoice ? null : (
              <RecordVoidControl
                source={sourceKind(quickRecord)}
                record={quickRecord}
                onDone={async () => {
                  setQuickRecord(undefined);
                  await load();
                }}
              />
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
