"use client";

import type { ReportSnapshotContract } from "@naai-erp/contracts";
import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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

export function Readiness({ value }: { value: ReportSnapshotContract["readiness"] }) {
  return value === "final" ? (
    <Badge>Final</Badge>
  ) : (
    <Badge variant="destructive">Cần rà soát · chưa phải bản cuối</Badge>
  );
}

export function PreviewAlert({ fallback }: { fallback: boolean }) {
  return fallback ? (
    <Alert>
      <Info />
      <AlertTitle>Dữ liệu preview được gắn nhãn</AlertTitle>
      <AlertDescription>
        API local chưa có dữ liệu hoặc chưa kết nối. Các bản ghi bên dưới là fixture xác định để
        trải nghiệm UI, không phải số liệu thật.
      </AlertDescription>
    </Alert>
  ) : null;
}

export function SourceDialog({
  snapshot,
  open,
  onOpenChange,
}: {
  snapshot?: ReportSnapshotContract;
  open: boolean;
  onOpenChange(open: boolean): void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90vh,48rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nguồn và readiness</DialogTitle>
          <DialogDescription>
            Đường biên dữ liệu bất biến dùng để tạo file bàn giao.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 text-sm">
          <Readiness value={snapshot?.readiness ?? "review_required"} />
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Snapshot hash</dt>
              <dd className="break-all font-mono">{snapshot?.snapshotHash}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Result hash</dt>
              <dd className="break-all font-mono">{snapshot?.resultHash}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ledger fingerprint</dt>
              <dd className="break-all font-mono">{snapshot?.ledgerCutoff.sourceFingerprint}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Cutoff</dt>
              <dd>{snapshot?.ledgerCutoff.throughDate}</dd>
            </div>
          </dl>
          {(snapshot?.unresolvedItems.length ?? 0) > 0 ? (
            <Alert variant="destructive">
              <AlertTitle>{snapshot?.unresolvedItems.length} mục chưa xử lý</AlertTitle>
              <AlertDescription>
                {snapshot?.unresolvedItems.map((item) => item.message).join(" · ")}
              </AlertDescription>
            </Alert>
          ) : null}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Đóng</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
