"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FocusedRecordListWorkspace } from "../focused-record-workspaces";
import { ProjectCostsWorkspace } from "../project-cost-workspaces";
import { ProjectBudgetWorkspace } from "../project-revenue-workspaces";
import {
  type DirectoryRow,
  formatDateOnly,
  formatDirectoryMoney,
  rowValue,
} from "./directory-presentation";

export function ProjectRecordSections({
  projectId,
  record,
  primaryContract,
  projectContracts,
  projectMilestones,
}: Readonly<{
  projectId: string;
  record: DirectoryRow;
  primaryContract?: DirectoryRow;
  projectContracts: readonly DirectoryRow[];
  projectMilestones: readonly DirectoryRow[];
}>) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Tiến độ & mốc bàn giao</CardTitle>
          <CardDescription className="text-xs">
            Dự án đại diện cho hợp đồng thương mại; các mốc dùng cho backlog, nghiệm thu và ghi nhận
            doanh thu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {projectContracts.length > 1 ? (
            <Alert variant="destructive">
              <AlertTitle>Dữ liệu hợp đồng cần hợp nhất</AlertTitle>
              <AlertDescription>
                Dự án đang có {projectContracts.length} bản ghi hợp đồng cũ. Hãy hợp nhất về một bản
                ghi trước khi dùng giá trị thương mại để quản trị.
              </AlertDescription>
            </Alert>
          ) : null}
          {projectMilestones.length ? (
            <div className="grid gap-2 md:grid-cols-2">
              {projectMilestones.map((milestone) => (
                <div key={rowValue(milestone, "id")} className="rounded-md bg-muted/30 p-3 text-sm">
                  <p className="font-medium">{rowValue(milestone, "name")}</p>
                  <p className="text-xs text-muted-foreground">
                    Hạn {formatDateOnly(rowValue(milestone, "due_on"))} ·{" "}
                    {formatDirectoryMoney(
                      rowValue(milestone, "amount_minor"),
                      primaryContract
                        ? rowValue(primaryContract, "currency")
                        : rowValue(record, "currency"),
                    )}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {projectContracts.length
                ? "Chưa cập nhật mốc thực hiện cho dự án."
                : "Chưa cập nhật thông tin hợp đồng và mốc thực hiện cho dự án."}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">1. Hóa đơn Dự án (Bán ra & Mua vào)</CardTitle>
          <CardDescription className="text-xs">
            Toàn bộ hóa đơn phát sinh doanh thu và chi phí gắn với mã dự án này.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FocusedRecordListWorkspace kind="documents" initialProjectId={projectId} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">2. Ngân sách & Ghi nhận Doanh thu</CardTitle>
          <CardDescription className="text-xs">
            Budget versions, scope changes và các mốc doanh thu (recognized, invoiced, collected)
            của dự án.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectBudgetWorkspace projectId={projectId} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">3. Chi phí Dự án (Project Costs)</CardTitle>
          <CardDescription className="text-xs">
            Chi tiết các khoản chi phí mua ngoài, vật tư, nhân công gắn liền với dự án.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectCostsWorkspace projectId={projectId} />
        </CardContent>
      </Card>
    </div>
  );
}

export function ProjectDeleteDialog({
  open,
  onOpenChange,
  reason,
  onReasonChange,
  deleting,
  onConfirm,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reason: string;
  onReasonChange: (reason: string) => void;
  deleting: boolean;
  onConfirm: () => void | Promise<void>;
}>) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xóa dự án vận hành?</AlertDialogTitle>
          <AlertDialogDescription>
            Dự án chỉ được xóa khi không có chứng từ, chi phí, phân bổ, ngân sách hoặc bút toán tham
            chiếu. Lịch sử audit của thao tác xóa vẫn được giữ lại.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor="project-delete-reason">Lý do xóa</FieldLabel>
          <Input
            id="project-delete-reason"
            value={reason}
            onChange={(event) => onReasonChange(event.target.value)}
            placeholder="Ví dụ: Bản ghi nhập trùng"
          />
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Giữ lại</AlertDialogCancel>
          <AlertDialogAction
            disabled={deleting || !reason.trim()}
            onClick={(event) => {
              event.preventDefault();
              void onConfirm();
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? "Đang xóa…" : "Xóa dự án"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
