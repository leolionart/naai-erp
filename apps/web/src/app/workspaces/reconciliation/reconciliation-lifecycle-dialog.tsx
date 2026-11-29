"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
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
import { Spinner } from "@/components/ui/spinner";
import type { LifecycleAction } from "./reconciliation-queries";

export function LifecycleDialog({
  action,
  busy,
  onClose,
  onSubmit,
}: Readonly<{
  action?: LifecycleAction;
  busy: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  return (
    <Dialog open={Boolean(action)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>
              {action === "reconcile" ? "Xác nhận đối soát" : "Hủy đối soát"}
            </DialogTitle>
            <DialogDescription>
              {action === "reconcile"
                ? "API khóa allocation và tạo journal."
                : "API tạo reversal journal và đưa giao dịch về needs_review."}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="py-4">
            <Field>
              <FieldLabel htmlFor="lifecycle-reason">Lý do audit</FieldLabel>
              <Input id="lifecycle-reason" name="reason" required />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant={action === "unreconcile" ? "destructive" : "default"}
              disabled={busy}
            >
              {busy ? <Spinner /> : null}Xác nhận
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
