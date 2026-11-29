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
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { PlanningAction } from "./planning-helpers";

export function PlanningActionDialogs({
  action,
  onClearAction,
  reason,
  onReasonChange,
  onConfirm,
}: Readonly<{
  action?: PlanningAction;
  onClearAction: () => void;
  reason: string;
  onReasonChange: (value: string) => void;
  onConfirm: () => Promise<void>;
}>) {
  const dangerous = action === "supersede";
  return (
    <>
      <Dialog open={action === "publish"} onOpenChange={(open) => !open && onClearAction()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish version?</DialogTitle>
            <DialogDescription>
              Version sau publish là nguồn kế hoạch được chọn; actual data không bị thay đổi.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="publish-reason">Ghi chú</FieldLabel>
            <Input
              id="publish-reason"
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button disabled={!reason.trim()} onClick={() => void onConfirm()}>
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={dangerous} onOpenChange={(open) => !open && onClearAction()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supersede version?</AlertDialogTitle>
            <AlertDialogDescription>
              Version cũ vẫn được giữ để audit. Hãy ghi lý do thay đổi trước khi tiếp tục.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor="supersede-reason">Lý do thay thế</FieldLabel>
            <Input
              id="supersede-reason"
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
            />
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ nguyên</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={!reason.trim()}
              onClick={() => void onConfirm()}
            >
              Supersede
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
