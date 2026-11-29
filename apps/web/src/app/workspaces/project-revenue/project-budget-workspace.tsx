"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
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
import type { BudgetVersion } from "@/lib/api";
import { todayIsoDate } from "./project-revenue-helpers";
import { RevenueAxesCards } from "./revenue-axes-cards";
import { useProjectBudgetData } from "./use-project-revenue-client";

export function ProjectBudgetWorkspace({ projectId }: Readonly<{ projectId: string }>) {
  const params = useSearchParams();
  const asOf = params.get("asOf") || todayIsoDate();
  const { rows, axes, dialog, setDialog, createBudget } = useProjectBudgetData(projectId, asOf);

  const columns: readonly FinancialColumn<BudgetVersion>[] = [
    {
      id: "version",
      header: "Version",
      cell: (r) => (
        <Link
          className="font-medium underline"
          href={`/projects/${projectId}/budget/versions/${r.id}`}
        >
          v{r.versionNumber} · {r.kind}
        </Link>
      ),
    },
    {
      id: "revenue",
      header: "Revenue",
      align: "right",
      cell: (r) => <MoneyCell minor={r.revenueTotalMinor} />,
    },
    {
      id: "cost",
      header: "Costs",
      align: "right",
      cell: (r) => <MoneyCell minor={r.directCostTotalMinor} />,
    },
    { id: "state", header: "State", cell: (r) => <StatusBadge status={r.state} /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between">
        <Button variant="outline" asChild>
          <Link href="/scope-changes">Scope changes</Link>
        </Button>
      </div>
      <RevenueAxesCards axes={axes} />
      <Card>
        <CardHeader>
          <CardTitle>Project budget versions</CardTitle>
          <CardDescription>
            Approved version không bị rewrite; scope change tạo delta riêng.
          </CardDescription>
          <CardAction>
            <Button onClick={() => setDialog(true)}>Tạo budget version</Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <FinancialDataTable rows={rows} columns={columns} rowKey={(r) => r.id} />
        </CardContent>
      </Card>
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <form onSubmit={createBudget}>
            <DialogHeader>
              <DialogTitle>Tạo budget version</DialogTitle>
              <DialogDescription>Short form cho một version mới.</DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              {[
                ["name", "Tên version"],
                ["revenue", "Revenue budget"],
                ["directCost", "Direct cost"],
                ["reason", "Reason"],
              ].map(([n, l]) => (
                <Field key={n}>
                  <FieldLabel htmlFor={`budget-${n}`}>{l}</FieldLabel>
                  <Input id={`budget-${n}`} name={n} required />
                </Field>
              ))}
              <Field>
                <FieldLabel htmlFor="budget-currency">Currency</FieldLabel>
                <Input id="budget-currency" name="currency" defaultValue="VND" />
              </Field>
              <Field>
                <FieldLabel htmlFor="budget-effective">Effective from</FieldLabel>
                <Input id="budget-effective" name="effectiveFrom" type="date" required />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button type="submit">Tạo draft version</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
