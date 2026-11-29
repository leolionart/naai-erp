"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PlanningCreateDialog } from "./planning-create-dialog";
import { PlanningFilterPopover } from "./planning-filter-popover";
import { buildPlanningFilterParams, type PlanningKind, type PlanningRow } from "./planning-helpers";
import { usePlanningQueueData } from "./use-planning-data";

export function PlanningQueueWorkspace({ kind }: Readonly<{ kind: PlanningKind }>) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    rows,
    loading,
    error,
    createOpen,
    setCreateOpen,
    filtersOpen,
    setFiltersOpen,
    searchParams,
    create,
  } = usePlanningQueueData(kind);

  function applyFilters(form: FormData) {
    const query = buildPlanningFilterParams(form);
    router.replace(query.size ? `${pathname}?${query}` : pathname);
    setFiltersOpen(false);
  }

  const columns: readonly FinancialColumn<PlanningRow>[] = [
    {
      id: "version",
      header: "Version",
      cell: (row) => (
        <div className="flex min-w-44 flex-col gap-0.5">
          <Link
            className="font-medium underline"
            href={`/forecast/${kind === "targets" ? "targets" : "scenarios"}/${encodeURIComponent(row.id)}`}
          >
            {row.id}
          </Link>
          <span className="text-xs text-muted-foreground">
            v{row.versionNumber} · {row.actualBasis}
          </span>
        </div>
      ),
    },
    {
      id: "period",
      header: "Period",
      cell: (row) => (
        <span className="whitespace-nowrap">
          {row.startsOn} → {row.endsOn}
        </span>
      ),
    },
    {
      id: "basis",
      header: kind === "targets" ? "Target" : "Scenario",
      cell: (row) =>
        "amountMinor" in row ? (
          <MoneyCell minor={row.amountMinor} />
        ) : (
          <span className="capitalize">
            {row.scenario}
            {row.customScenarioName ? ` · ${row.customScenarioName}` : ""}
          </span>
        ),
    },
    { id: "state", header: "State", cell: (row) => <StatusBadge status={row.state} /> },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex justify-end gap-3">
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setFiltersOpen(true)}>
            Bộ lọc
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            {kind === "targets" ? "Tạo target" : "Tạo scenario"}
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            {kind === "targets" ? "Revenue target versions" : "Forecast scenario versions"}
          </CardTitle>
          <CardDescription>
            {kind === "targets"
              ? "Target theo kỳ và selected actual basis; revision không ghi đè version đã publish."
              : "Base, best, worst và custom scenario; snapshot cuối tháng được giữ để review accuracy."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FinancialDataTable
            rows={rows}
            columns={columns}
            rowKey={(row) => row.id}
            loading={loading}
            error={error}
            emptyTitle={kind === "targets" ? "Chưa có revenue target" : "Chưa có forecast scenario"}
          />
        </CardContent>
      </Card>

      <PlanningCreateDialog
        kind={kind}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={create}
      />

      <PlanningFilterPopover
        kind={kind}
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        searchParams={searchParams}
        onApply={applyFilters}
      />
    </div>
  );
}
