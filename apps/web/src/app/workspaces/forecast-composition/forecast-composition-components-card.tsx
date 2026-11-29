"use client";

import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ForecastComponent, ForecastComposition } from "@/lib/api";
import {
  type ForecastComponentTransitionDraft,
  SECTION_LABELS,
} from "./forecast-composition-queries";

export function ForecastCompositionSummaryMetrics({
  composition,
  loading,
}: Readonly<{
  composition?: ForecastComposition;
  loading: boolean;
}>) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <MetricCard
        title="Projected revenue"
        value={composition?.projectedRevenueMinor}
        loading={loading}
      />
      <MetricCard
        title="Projected expense"
        value={composition?.projectedExpenseMinor}
        loading={loading}
      />
      <MetricCard
        title="Projected closing cash"
        value={composition?.projectedClosingCashMinor}
        loading={loading}
      />
    </div>
  );
}

export function ForecastCompositionComponentsCard({
  composition,
  rows,
  loading,
  onSelect,
  onEdit,
  onTransition,
  onDelete,
}: Readonly<{
  composition?: ForecastComposition;
  rows: ForecastComponent[];
  loading: boolean;
  onSelect: (component: ForecastComponent) => void;
  onEdit: (component: ForecastComponent) => void;
  onTransition: (draft: ForecastComponentTransitionDraft) => void;
  onDelete: (component: ForecastComponent) => void;
}>) {
  const columns: readonly FinancialColumn<ForecastComponent>[] = [
    {
      id: "source",
      header: "Cấu phần",
      cell: (row) => (
        <button
          className="flex min-w-48 flex-col gap-0.5 text-left underline"
          onClick={() => onSelect(row)}
        >
          <span className="font-medium">{row.kind}</span>
          <span className="text-xs text-muted-foreground">
            {row.source.type} · {row.source.id}
          </span>
        </button>
      ),
    },
    {
      id: "section",
      header: "Section",
      cell: (row) => <Badge variant="outline">{SECTION_LABELS[row.section]}</Badge>,
    },
    { id: "date", header: "Scheduled", cell: (row) => row.scheduledOn },
    {
      id: "amount",
      header: "Weighted amount",
      cell: (row) => <MoneyCell minor={row.weightedAmountMinor} />,
    },
    { id: "state", header: "Review", cell: (row) => <StatusBadge status={row.reviewState} /> },
    {
      id: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap gap-2">
          {row.nextActions.includes("update") ? (
            <Button size="sm" variant="outline" onClick={() => onEdit(row)}>
              Edit
            </Button>
          ) : null}
          {row.nextActions.includes("review") ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onTransition({ component: row, action: "review" })}
            >
              Review
            </Button>
          ) : null}
          {row.nextActions.includes("exclude") ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => onTransition({ component: row, action: "exclude" })}
            >
              Exclude
            </Button>
          ) : null}
          {row.nextActions.includes("delete") ? (
            <Button size="sm" variant="destructive" onClick={() => onDelete(row)}>
              Delete
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cấu phần dự báo</CardTitle>
        <CardDescription>
          {composition
            ? `${composition.actualBasis} actual through ${composition.asOfDate} · formula ${composition.formulaVersion}`
            : "Đang tải công thức và nguồn dữ liệu."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FinancialDataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          loading={loading}
          error={undefined}
          emptyTitle="Chưa có cấu phần phù hợp"
        />
      </CardContent>
    </Card>
  );
}

function MetricCard({
  title,
  value,
  loading,
}: Readonly<{ title: string; value?: string; loading: boolean }>) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle>
          {loading || value === undefined ? (
            "—"
          ) : (
            <MoneyCell minor={value} className="text-left text-2xl" />
          )}
        </CardTitle>
      </CardHeader>
    </Card>
  );
}
