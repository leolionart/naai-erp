"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AccountantExportContract } from "@naai-erp/contracts";
import { ArrowLeft, Download, Info } from "lucide-react";
import { ModulePage } from "@/components/layout/module-page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuthenticatedApiClient } from "@/lib/api";
import {
  buildAccountantExportDownloadFilename,
  demoExport,
  reportLabels,
} from "./report-export-catalog";
import { PreviewAlert, Readiness, SourceDialog } from "./snapshot-readiness-dialog";

export function AccountantExportDetailWorkspace({
  exportId,
  version,
}: {
  exportId: string;
  version?: string;
}) {
  const { client, connection, token, hydrated, hasToken } = useAuthenticatedApiClient();
  const [item, setItem] = useState<AccountantExportContract>({ ...demoExport, id: exportId });
  const [fallback, setFallback] = useState(true);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [supersedeOpen, setSupersedeOpen] = useState(false);
  const [supersedeReason, setSupersedeReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hydrated || !hasToken) return;
    const query = version ? `?version=${encodeURIComponent(version)}` : "";
    void client
      .data<AccountantExportContract>(`accountant-exports/${encodeURIComponent(exportId)}${query}`)
      .then((r) => {
        setItem(r);
        setFallback(false);
      })
      .catch(() => undefined);
  }, [client, exportId, hasToken, hydrated, version]);

  async function download() {
    if (fallback) {
      const blob = new Blob(
        ["Preview ERP-650: connect API to download the real accountant export."],
        { type: "text/plain" },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `preview-${item.id}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const url = `${connection.baseUrl}/api/v1/organizations/${encodeURIComponent(connection.organizationId)}/accountant-exports/${encodeURIComponent(item.id)}/versions/${item.version}/download`;
    const response = await fetch(url, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      setError(`Không thể tải file (HTTP ${response.status}).`);
      return;
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = buildAccountantExportDownloadFilename(item);
    anchor.click();
    URL.revokeObjectURL(objectUrl);
  }

  async function supersede() {
    setError("");
    try {
      const updated = await client.data<AccountantExportContract>(
        `accountant-exports/${encodeURIComponent(item.id)}/versions/${item.version}/supersede`,
        { method: "POST", body: { reason: supersedeReason } },
      );
      setItem(updated);
      setSupersedeOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể đánh dấu đã thay thế.");
      setSupersedeOpen(false);
    }
  }

  return (
    <ModulePage
      title="Chi tiết gói xuất"
      description="Kiểm tra nguồn, hash và readiness trước khi tải file bàn giao."
      section="Xuất dữ liệu kế toán"
    >
      <div className="flex flex-col gap-6">
        <PreviewAlert fallback={fallback} />
        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="ghost" asChild>
            <Link href="/reports/accountant-exports">
              <ArrowLeft data-icon="inline-start" />
              Danh sách gói xuất
            </Link>
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setSourceOpen(true)}>
              <Info data-icon="inline-start" />
              Nguồn dữ liệu
            </Button>
            <Button onClick={() => void download()}>
              <Download data-icon="inline-start" />
              Tải {item.format.toUpperCase()}
            </Button>
            {item.state === "generated" && !fallback ? (
              <Button variant="outline" onClick={() => setSupersedeOpen(true)}>
                Đánh dấu đã thay thế
              </Button>
            ) : null}
          </div>
        </div>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Thao tác thất bại</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {item.snapshot.readiness === "review_required" ? (
          <Alert variant="destructive">
            <AlertTitle>Gói rà soát — không phải bản cuối</AlertTitle>
            <AlertDescription>
              Snapshot còn unresolved item. File có thể tải để review nhưng không được xem là báo
              cáo final.
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>Báo cáo</CardDescription>
              <CardTitle>{reportLabels[item.snapshot.reportKind]}</CardTitle>
            </CardHeader>
            <CardContent>{item.snapshot.period.asOfDate}</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Phiên bản</CardDescription>
              <CardTitle>
                {item.format.toUpperCase()} · v{item.version}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {item.state === "generated" ? "Đang hiệu lực" : "Đã thay thế"}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Readiness</CardDescription>
              <CardTitle>
                <Readiness value={item.snapshot.readiness} />
              </CardTitle>
            </CardHeader>
            <CardContent>
              {item.isFinal ? "Có thể bàn giao final" : "Chỉ dùng để rà soát"}
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Định danh kiểm toán</CardTitle>
            <CardDescription>Hash dùng để chứng minh file khớp snapshot.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Workbook hash</dt>
                <dd className="break-all font-mono text-sm">{item.workbookHash}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Snapshot result hash</dt>
                <dd className="break-all font-mono text-sm">{item.snapshot.resultHash}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Người tạo</dt>
                <dd>{item.createdBy}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Thời điểm</dt>
                <dd>{new Date(item.createdAt).toLocaleString("vi-VN")}</dd>
              </div>
            </dl>
          </CardContent>
          <CardFooter>
            <Button variant="outline" asChild>
              <Link
                href={`/reports/report-snapshots/${item.snapshotId}?version=${item.snapshotVersion}`}
              >
                Mở snapshot nguồn
              </Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
      <SourceDialog snapshot={item.snapshot} open={sourceOpen} onOpenChange={setSourceOpen} />
      <Dialog open={supersedeOpen} onOpenChange={setSupersedeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đánh dấu gói xuất đã thay thế</DialogTitle>
            <DialogDescription>
              Thao tác giữ nguyên file và audit trail nhưng ngăn nhầm lẫn với bản đang hiệu lực.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="supersede-reason">Lý do</FieldLabel>
              <Input
                id="supersede-reason"
                value={supersedeReason}
                onChange={(event) => setSupersedeReason(event.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSupersedeOpen(false)}>
              Hủy
            </Button>
            <Button disabled={!supersedeReason.trim()} onClick={() => void supersede()}>
              Xác nhận thay thế
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ModulePage>
  );
}
