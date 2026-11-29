"use client";

import { type ReactNode, useState } from "react";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { projectRevenueApi } from "@/lib/api";
import { isDangerousRevenueAction } from "./project-revenue-helpers";
import { useProjectRevenueClient } from "./use-project-revenue-client";

export function Detail({ label, value }: Readonly<{ label: string; value: ReactNode }>) {
  return (
    <div>
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="font-medium">{value}</div>
    </div>
  );
}

export function Queue<Row extends { id: string; state: string }>({
  title,
  description,
  rows,
  columns,
  action,
}: Readonly<{
  title: string;
  description: string;
  rows: readonly Row[];
  columns: readonly FinancialColumn<Row>[];
  action?: ReactNode;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent>
        <FinancialDataTable rows={rows} columns={columns} rowKey={(r) => r.id} />
      </CardContent>
    </Card>
  );
}

export function LifecycleActions({
  resource,
  path,
  reload,
}: Readonly<{
  resource: { resourceVersion: string; nextActions: readonly string[] };
  path: string;
  reload: () => Promise<void>;
}>) {
  const client = useProjectRevenueClient();
  const [action, setAction] = useState<string>();
  const [reason, setReason] = useState("");
  const dangerous = isDangerousRevenueAction(action);

  async function run() {
    if (!action) return;
    await client.data(projectRevenueApi.action(path, action), {
      method: "POST",
      body: { schemaVersion: 1, expectedResourceVersion: resource.resourceVersion, reason },
    });
    setAction(undefined);
    setReason("");
    await reload();
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(resource.nextActions ?? []).map((a) => (
          <Button
            key={a}
            variant={isDangerousRevenueAction(a) ? "destructive" : "outline"}
            onClick={() => setAction(a)}
          >
            {a}
          </Button>
        ))}
      </div>
      <Dialog open={Boolean(action && !dangerous)} onOpenChange={(o) => !o && setAction(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{action} resource</DialogTitle>
            <DialogDescription>
              Lifecycle action có expected version và audit reason.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="revenue-action-reason">Reason</FieldLabel>
              <Input
                id="revenue-action-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button onClick={() => void run()} disabled={!reason.trim()}>
              Xác nhận
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={dangerous} onOpenChange={(o) => !o && setAction(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{action} resource?</AlertDialogTitle>
            <AlertDialogDescription>
              Hành động giữ lịch sử và có thể tạo reversal/superseding version.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="danger-reason">Reason</FieldLabel>
              <Input
                id="danger-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          </FieldGroup>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ nguyên</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void run()}
              disabled={!reason.trim()}
            >
              Xác nhận
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
