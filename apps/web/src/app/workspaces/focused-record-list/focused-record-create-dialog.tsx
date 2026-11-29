"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentForm, ExpenseForm } from "@/components/forms/document-expense-forms";
import { createSubmitLabel, type WorkflowCreateCapabilities } from "../solopreneur-create-policy";
import { FocusedRecordErrorAlert } from "../focused-record-alerts";
import type { Kind, Row } from "../focused-record-shared";

export function FocusedRecordCreateDialog({
  kind,
  current,
  open,
  onOpenChange,
  actionError,
  createBusy,
  workflowCapabilities,
  clients,
  payees,
  parties,
  employees,
  freelancers,
  projects,
  onSubmit,
}: {
  kind: Kind;
  current: { newTitle: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionError: string;
  createBusy: boolean;
  workflowCapabilities: WorkflowCreateCapabilities | undefined;
  clients: Row[];
  payees: Row[];
  parties: Row[];
  employees: Row[];
  freelancers: Row[];
  projects: Row[];
  onSubmit: (body: Row) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{current.newTitle}</DialogTitle>
          <DialogDescription>
            {kind === "documents"
              ? "Chọn khách hàng theo tên hiển thị; hệ thống vẫn lưu đúng ID liên kết."
              : "Chọn đối tác và nhân viên theo tên hiển thị; hệ thống vẫn lưu đúng ID liên kết."}
          </DialogDescription>
        </DialogHeader>
        <FocusedRecordErrorAlert kind="action" message={actionError} />
        {kind === "documents" ? (
          <DocumentForm
            busy={createBusy}
            parties={clients}
            purchaseParties={payees}
            projects={projects}
            submitLabel={createSubmitLabel(workflowCapabilities)}
            onSubmit={(body) => onSubmit(body)}
          />
        ) : (
          <ExpenseForm
            busy={createBusy}
            parties={parties}
            payees={payees}
            employees={employees}
            freelancers={freelancers}
            projects={projects}
            submitLabel={createSubmitLabel(workflowCapabilities)}
            onSubmit={(body) => onSubmit(body)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
