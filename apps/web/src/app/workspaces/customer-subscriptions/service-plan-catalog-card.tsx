"use client";

import { useState } from "react";
import { Pencil, Settings2, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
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
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuthenticatedApiClient } from "@/lib/api";
import { formatMinorVnd } from "@/lib/format/money";
import { type ServicePlan, intervalOptions, labelFor } from "./subscription-presentation";

export function ServicePlanCatalogCard({
  plans,
  onCreatePlan,
  onEditPlan,
  onSaved,
}: Readonly<{
  plans: readonly ServicePlan[];
  onCreatePlan(): void;
  onEditPlan(plan: ServicePlan): void;
  onSaved(): Promise<void>;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Danh mục gói dịch vụ</CardTitle>
        <CardDescription>
          Giá và chu kỳ mặc định; ngừng dùng vẫn giữ nguyên các subscription lịch sử.
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={onCreatePlan}>
            <Settings2 data-icon="inline-start" /> Thêm loại dịch vụ
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {plans.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Chưa có gói dịch vụ</EmptyTitle>
              <EmptyDescription>
                Tạo gói để dùng làm mẫu khi đăng ký dịch vụ cho khách hàng.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã</TableHead>
                <TableHead>Tên dịch vụ</TableHead>
                <TableHead>Giá mặc định</TableHead>
                <TableHead>Chu kỳ</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell className="font-mono">{plan.code}</TableCell>
                  <TableCell>{plan.name}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatMinorVnd(plan.defaultPriceMinor)}
                  </TableCell>
                  <TableCell>
                    Mỗi {plan.intervalCount !== "1" ? `${plan.intervalCount} ` : ""}
                    {labelFor(intervalOptions, plan.billingInterval).toLocaleLowerCase("vi")}, ngày{" "}
                    {plan.billingDay}
                  </TableCell>
                  <TableCell>
                    <Badge variant={plan.isActive ? "secondary" : "outline"}>
                      {plan.isActive ? "Đang dùng" : "Ngừng dùng"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => onEditPlan(plan)}>
                        <Pencil data-icon="inline-start" /> Sửa
                      </Button>
                      {plan.isActive ? (
                        <DeactivatePlanButton plan={plan} onSaved={onSaved} />
                      ) : null}
                      {plan.permittedNextActions.includes("delete") ? (
                        <DeletePlanButton plan={plan} onSaved={onSaved} />
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function DeletePlanButton({
  plan,
  onSaved,
}: Readonly<{ plan: ServicePlan; onSaved(): Promise<void> }>) {
  const { client } = useAuthenticatedApiClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    setBusy(true);
    setError("");
    try {
      await client.data(`service-plans/${encodeURIComponent(plan.id)}`, {
        method: "DELETE",
        body: { schemaVersion: 1, reason: "Xóa gói dịch vụ chưa từng được sử dụng" },
        ...(plan.version ? { expectedVersion: plan.version } : {}),
      });
      await onSaved();
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể xóa gói dịch vụ.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>
        <Trash2 data-icon="inline-start" /> Xóa
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Xóa gói dịch vụ?</DialogTitle>
            <DialogDescription>
              Chỉ gói chưa từng được subscription tham chiếu mới có thể xóa. Thao tác này không áp
              dụng cho gói đã có lịch sử sử dụng.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm font-medium">{plan.name}</p>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void remove()}
            >
              {busy ? "Đang xóa…" : "Xác nhận xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DeactivatePlanButton({
  plan,
  onSaved,
}: Readonly<{ plan: ServicePlan; onSaved(): Promise<void> }>) {
  const { client } = useAuthenticatedApiClient();
  const [busy, setBusy] = useState(false);
  async function deactivate() {
    setBusy(true);
    try {
      await client.data(`service-plans/${encodeURIComponent(plan.id)}/deactivate`, {
        method: "POST",
        body: { schemaVersion: 1, reason: "Ngừng sử dụng gói dịch vụ từ giao diện quản trị" },
        ...(plan.version ? { expectedVersion: plan.version } : {}),
      });
      await onSaved();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={() => void deactivate()}>
      {busy ? "Đang xử lý…" : "Ngừng dùng"}
    </Button>
  );
}
