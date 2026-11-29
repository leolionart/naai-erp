"use client";

import { useEffect, useState } from "react";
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
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuthenticatedApiClient } from "@/lib/api";
import { type ServicePlan, digitsOnly, formatInputMoney } from "./subscription-presentation";

export function ServicePlanDialog({
  initial,
  open,
  onOpenChange,
  onSaved,
}: Readonly<{
  initial: ServicePlan | null | undefined;
  open: boolean;
  onOpenChange(open: boolean): void;
  onSaved(): Promise<void>;
}>) {
  const { client } = useAuthenticatedApiClient();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setPrice(formatInputMoney(initial?.defaultPriceMinor ?? ""));
      setError("");
    }
  }, [initial, open]);
  async function submit() {
    const data = {
      schemaVersion: 1,
      name: name.trim(),
      defaultUnitPriceMinor: digitsOnly(price),
      ...(initial ? { reason: "Cập nhật gói dịch vụ từ giao diện quản trị" } : {}),
    };
    setBusy(true);
    setError("");
    try {
      await client.data(
        initial ? `service-plans/${encodeURIComponent(initial.id)}` : "service-plans",
        {
          method: initial ? "PATCH" : "POST",
          body: data,
          ...(initial?.version ? { expectedVersion: initial.version } : {}),
        },
      );
      await onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể lưu gói dịch vụ.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? "Sửa gói dịch vụ" : "Thêm gói dịch vụ"}</DialogTitle>
          <DialogDescription>
            {initial
              ? "Cập nhật tên và giá; mã, dòng dịch vụ và chu kỳ hiện có được giữ nguyên."
              : "Chỉ cần tên và giá. Mã gói được tự sinh; chu kỳ mặc định là hàng tháng."}
          </DialogDescription>
        </DialogHeader>
        <form action={submit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="plan-name">Tên dịch vụ</FieldLabel>
              <Input
                id="plan-name"
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="plan-price">Giá mặc định mỗi kỳ</FieldLabel>
              <Input
                id="plan-price"
                inputMode="numeric"
                value={price}
                onChange={(event) => setPrice(formatInputMoney(event.target.value))}
                required
              />
              <FieldDescription>
                Đơn vị VND, áp dụng cho mỗi {initial ? "kỳ hiện có" : "tháng"}.
              </FieldDescription>
            </Field>
          </FieldGroup>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={busy || !name.trim() || !digitsOnly(price)}>
              {busy ? "Đang lưu…" : "Lưu gói dịch vụ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
