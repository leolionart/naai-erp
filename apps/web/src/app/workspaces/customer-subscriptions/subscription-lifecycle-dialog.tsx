"use client";

import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Textarea } from "@/components/ui/textarea";
import { useAuthenticatedApiClient } from "@/lib/api";
import { type Subscription, actionLabel } from "./subscription-presentation";

export function LifecycleDialog({
  selection,
  onOpenChange,
  onSaved,
}: Readonly<{
  selection?: { subscription: Subscription; action: string };
  onOpenChange(open: boolean): void;
  onSaved(): Promise<void>;
}>) {
  const { client } = useAuthenticatedApiClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(formData: FormData) {
    if (!selection) return;
    setBusy(true);
    setError("");
    try {
      await client.data(
        `customer-service-subscriptions/${encodeURIComponent(selection.subscription.id)}/${selection.action}`,
        {
          method: "POST",
          body: {
            schemaVersion: 1,
            effectiveOn: String(formData.get("effective_on") ?? ""),
            reason: String(formData.get("reason") ?? "").trim(),
          },
          ...(selection.subscription.version
            ? { expectedVersion: selection.subscription.version }
            : {}),
        },
      );
      await onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể đổi trạng thái.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={Boolean(selection)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {selection ? actionLabel(selection.action) : "Cập nhật trạng thái"} subscription
          </DialogTitle>
          <DialogDescription>
            Thay đổi có ngày hiệu lực và được lưu vào lịch sử kiểm toán; không tạo bút toán hay
            doanh thu.
          </DialogDescription>
        </DialogHeader>
        <form action={submit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="lifecycle-effective-on">Ngày hiệu lực</FieldLabel>
              <Input
                id="lifecycle-effective-on"
                name="effective_on"
                type="date"
                defaultValue={new Date().toLocaleDateString("en-CA", {
                  timeZone: "Asia/Ho_Chi_Minh",
                })}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="lifecycle-reason">Lý do</FieldLabel>
              <Textarea id="lifecycle-reason" name="reason" required />
            </Field>
          </FieldGroup>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Đang xử lý…" : "Xác nhận"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
