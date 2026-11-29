"use client";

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
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ForecastComponent } from "@/lib/api";
import type { ForecastComponentTransitionDraft } from "./forecast-composition-queries";

export function ForecastSourceDrilldownDialog({
  selected,
  onClose,
}: Readonly<{
  selected?: ForecastComponent;
  onClose: () => void;
}>) {
  return (
    <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[min(90vh,48rem)] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Source drill-down</DialogTitle>
          <DialogDescription>{selected?.id}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
          <Detail
            label="Section / kind"
            value={selected ? `${selected.section} · ${selected.kind}` : ""}
          />
          <Detail label="Original amount" value={selected?.amountMinor ?? ""} />
          <Detail label="Probability" value={selected ? `${selected.probabilityBps} bps` : ""} />
          <Detail
            label="Commercial root"
            value={
              selected?.source.commercialRootId
                ? `${selected.source.commercialRootType} · ${selected.source.commercialRootId}`
                : selected
                  ? `${selected.source.type} · ${selected.source.id}`
                  : ""
            }
          />
          <Detail
            label="Source snapshot"
            value={JSON.stringify(selected?.sourceSnapshot ?? {}, null, 2)}
          />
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

export function ForecastTransitionAlertDialog({
  transition,
  reason,
  onReasonChange,
  onClose,
  onConfirm,
}: Readonly<{
  transition?: ForecastComponentTransitionDraft;
  reason: string;
  onReasonChange: (reason: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}>) {
  return (
    <AlertDialog open={Boolean(transition)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {transition?.action === "review" ? "Review component?" : "Exclude component?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Hành động được audit và cần lý do quản trị.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor="transition-reason">Ghi chú</FieldLabel>
          <Input
            id="transition-reason"
            value={reason}
            onChange={(event) => onReasonChange(event.target.value)}
          />
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <AlertDialogAction disabled={!reason.trim()} onClick={onConfirm}>
            {transition?.action === "review" ? "Review" : "Exclude"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function DeleteForecastComponentAlertDialog({
  deleting,
  deleteReason,
  onDeleteReasonChange,
  onClose,
  onConfirm,
}: Readonly<{
  deleting?: ForecastComponent;
  deleteReason: string;
  onDeleteReasonChange: (reason: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}>) {
  return (
    <AlertDialog
      open={Boolean(deleting)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xóa cấu phần này?</AlertDialogTitle>
          <AlertDialogDescription>
            Xóa cấu phần khỏi bản dự báo nháp. Hành động được ghi nhật ký và không thể hoàn tác trên
            giao diện.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor="delete-component-reason">Ghi chú xoá</FieldLabel>
          <Input
            id="delete-component-reason"
            value={deleteReason}
            onChange={(event) => onDeleteReasonChange(event.target.value)}
          />
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <AlertDialogAction disabled={!deleteReason.trim()} onClick={onConfirm}>
            Xóa
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Detail({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <pre className="whitespace-pre-wrap break-words font-sans text-sm">{value || "—"}</pre>
    </div>
  );
}
