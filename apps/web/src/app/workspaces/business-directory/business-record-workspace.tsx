"use client";

import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomerRecordSections } from "./customer-record-sections";
import { DirectoryEditor } from "./directory-editor-dialog";
import {
  type DirectoryKind,
  formatDateOnly,
  formatDirectoryMoney,
  projectStateLabel,
  rowValue,
} from "./directory-presentation";
import { ProjectDeleteDialog, ProjectRecordSections } from "./project-record-sections";
import { useBusinessRecordData } from "./use-business-directory-data";

export function BusinessRecordWorkspace({
  kind,
  id,
}: Readonly<{ kind: DirectoryKind; id: string }>) {
  const [editor, setEditor] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const {
    client,
    record,
    error,
    clientParty,
    customerProjects,
    projectContracts,
    projectMilestones,
    deleting,
    reloadRecord,
    deleteProject,
  } = useBusinessRecordData(kind, id);

  if (error)
    return (
      <Alert variant="destructive">
        <AlertTitle>Không tải được hồ sơ</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );

  if (!record) return <p className="text-sm text-muted-foreground">Đang tải hồ sơ…</p>;

  const customer = kind === "customers";
  const clientName = clientParty
    ? String(clientParty.display_name || clientParty.name || rowValue(record, "client_party_id"))
    : rowValue(record, "client_party_id");
  const primaryContract = projectContracts.length === 1 ? projectContracts[0] : undefined;

  const rawName = customer ? rowValue(record, "display_name") : rowValue(record, "name");
  let projectName = rawName;
  let projectNote = rowValue(record, "notes") || rowValue(record, "description");

  if (!customer && rawName.includes(" — ")) {
    const parts = rawName.split(" — ");
    projectName = parts[0]!.trim();
    if (!projectNote) projectNote = parts.slice(1).join(" — ").trim();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle className="text-xl">{projectName}</CardTitle>
              <CardDescription className="font-mono text-xs mt-1">
                {customer ? `Mã khách hàng: ${id}` : `${rowValue(record, "code")} · ${id}`}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              {!customer ? (
                <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
                  Xóa dự án
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onClick={() => setEditor(true)}>
                Chỉnh sửa thông tin
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {customer ? (
            <>
              <Fact
                label="Mã số thuế"
                value={rowValue(record, "normalized_tax_id") || "Chưa cập nhật"}
              />
              <Fact label="Trạng thái" value={rowValue(record, "status")} />
              <Fact label="Liên kết nghiệp vụ" value="Hóa đơn đầu ra · Công nợ phải thu" />
            </>
          ) : (
            <>
              <Fact label="Khách hàng" value={clientName} />
              <Fact label="Loại hợp đồng" value={rowValue(record, "contract_type")} />
              <Fact
                label="Số hợp đồng"
                value={primaryContract ? rowValue(primaryContract, "reference") : "Chưa cập nhật"}
              />
              <Fact
                label="Ngày ký"
                value={
                  primaryContract ? formatDateOnly(rowValue(primaryContract, "signed_on")) : "—"
                }
              />
              <Fact
                label="Giá trị hợp đồng"
                value={
                  primaryContract
                    ? formatDirectoryMoney(
                        rowValue(primaryContract, "value_minor"),
                        rowValue(primaryContract, "currency"),
                      )
                    : "—"
                }
              />
              <Fact
                label="Mảng dịch vụ"
                value={rowValue(record, "default_service_line_code") || "Chưa phân loại"}
              />
              <Fact label="Trạng thái" value={projectStateLabel(rowValue(record, "state"))} />
              <Fact
                label="Ngân sách phê duyệt"
                value={formatDirectoryMoney(
                  rowValue(record, "budget_minor"),
                  rowValue(record, "currency"),
                )}
              />
              <Fact label="Ngày bắt đầu" value={formatDateOnly(rowValue(record, "starts_on"))} />
              <Fact
                label="Ngày kết thúc"
                value={
                  rowValue(record, "ends_on")
                    ? formatDateOnly(rowValue(record, "ends_on"))
                    : "Chưa xác định"
                }
              />
              {projectNote ? (
                <div className="col-span-full rounded-lg border p-3 bg-muted/20">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Ghi chú / Mới bổ sung
                  </p>
                  <p className="mt-1 font-medium text-sm text-foreground">{projectNote}</p>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      {customer ? (
        <CustomerRecordSections
          customerId={id}
          customerName={projectName}
          customerProjects={customerProjects}
        />
      ) : (
        <ProjectRecordSections
          projectId={id}
          record={record}
          primaryContract={primaryContract}
          projectContracts={projectContracts}
          projectMilestones={projectMilestones}
        />
      )}

      <DirectoryEditor
        kind={kind}
        open={editor}
        onOpenChange={setEditor}
        client={client}
        initial={record}
        onSaved={reloadRecord}
      />
      {!customer ? (
        <ProjectDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          reason={deleteReason}
          onReasonChange={setDeleteReason}
          deleting={deleting}
          onConfirm={() => deleteProject(deleteReason, () => setDeleteOpen(false))}
        />
      ) : null}
    </div>
  );
}

function Fact({ label, value: content }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium">{content || "—"}</p>
    </div>
  );
}
