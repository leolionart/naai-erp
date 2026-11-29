"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { AccountantExportContract, ReportSnapshotContract } from "@naai-erp/contracts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthenticatedApiClient } from "@/lib/api";
import { type ExportFormat, reportLabels } from "./report-export-catalog";

export function AccountantExportCreateDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
}) {
  const router = useRouter();
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const [snapshots, setSnapshots] = useState<readonly ReportSnapshotContract[]>([]);
  const [snapshotId, setSnapshotId] = useState("");
  const [format, setFormat] = useState<ExportFormat>("xlsx");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selected = snapshots.find((item) => item.id === snapshotId) ?? snapshots[0];

  useEffect(() => {
    if (!open || !hydrated || !hasToken) return;
    void client
      .data<{ items: ReportSnapshotContract[] }>("report-snapshots")
      .then((r) => {
        setSnapshots(r.items);
        if (r.items.length > 0) {
          setSnapshotId(r.items[0]!.id);
        } else {
          setSnapshotId("");
        }
      })
      .catch(() => undefined);
  }, [client, hasToken, hydrated, open]);

  async function create() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const result = await client.data<AccountantExportContract>("accountant-exports", {
        method: "POST",
        body: {
          snapshotId: selected.id,
          snapshotVersion: selected.version,
          format,
          reportKind: selected.reportKind,
        },
      });
      onOpenChange(false);
      router.push(`/reports/accountant-exports/${result.id}?version=${result.version}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tạo gói xuất.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cấu hình gói xuất</DialogTitle>
          <DialogDescription>
            Chọn một snapshot đã capture và định dạng bàn giao; file luôn gắn với đúng version của
            snapshot được chọn.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel>Snapshot</FieldLabel>
              <Select
                value={snapshotId}
                onValueChange={setSnapshotId}
                disabled={snapshots.length === 0}
              >
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={
                      snapshots.length === 0 ? "Chưa có snapshot nào" : "Chọn snapshot..."
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {snapshots.map((item) => (
                      <SelectItem key={`${item.id}-${item.version}`} value={item.id}>
                        {reportLabels[item.reportKind]} · {item.period.asOfDate} · v{item.version}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Định dạng</FieldLabel>
              <Select value={format} onValueChange={(value) => setFormat(value as ExportFormat)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="xlsx">XLSX workbook</SelectItem>
                    <SelectItem value="csv">CSV bundle</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
          {selected?.readiness === "review_required" ? (
            <Alert variant="destructive">
              <AlertTitle>Snapshot chưa final</AlertTitle>
              <AlertDescription>File tạo từ snapshot này chỉ dùng để rà soát.</AlertDescription>
            </Alert>
          ) : null}
          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Tạo gói xuất thất bại</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Hủy</Button>
          </DialogClose>
          <Button disabled={busy || !selected} onClick={() => void create()}>
            {busy ? "Đang tạo…" : "Tạo gói xuất"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
