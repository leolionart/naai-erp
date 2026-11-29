"use client";

import type { PerformanceResultStatusContract } from "@naai-erp/contracts";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { KpiCard } from "@/components/financial/kpi-card";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Button } from "@/components/ui/button";
import type { PerformanceComparison } from "@/lib/api";
import {
  basisLabels,
  comparisonRows,
  formatBps,
  unavailableReason,
  type ComparisonRow,
  type SourceSelection,
} from "./performance-comparison-helpers";

function ResultStatus({ status }: Readonly<{ status: PerformanceResultStatusContract }>) {
  return <StatusBadge status={status === "available" ? "verified" : "needs_review"} />;
}

export function Kpis({
  report,
  loading,
}: Readonly<{ report?: PerformanceComparison; loading: boolean }>) {
  const actual = report?.actualVsProratedTarget.numeratorMinor;
  const prorated = report?.proratedTargetMinor;
  const full = report?.actualVsFullTarget.denominatorMinor;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <KpiCard
        title="Actual MTD"
        period={report ? basisLabels[report.actualBasis] : "Actual basis đang chọn"}
        value={actual === null || actual === undefined ? "N/A" : <MoneyCell minor={actual} />}
        loading={loading}
      />
      <KpiCard
        title="Prorated target"
        period={report ? `${report.elapsedDays}/${report.periodDays} ngày trong kỳ` : "MTD target"}
        value={prorated === null || prorated === undefined ? "N/A" : <MoneyCell minor={prorated} />}
        comparison={report ? formatBps(report.actualVsProratedTarget.ratioBps) : undefined}
        loading={loading}
      />
      <KpiCard
        title="Full target"
        period={report ? `${report.period.startsOn} → ${report.period.endsOn}` : "Target cả kỳ"}
        value={full === null || full === undefined ? "N/A" : <MoneyCell minor={full} />}
        comparison={report ? formatBps(report.actualVsFullTarget.ratioBps) : undefined}
        loading={loading}
      />
    </div>
  );
}

export function ComparisonTable({
  report,
  loading,
  onSources,
}: Readonly<{
  report?: PerformanceComparison;
  loading: boolean;
  onSources?: (selection: SourceSelection) => void;
}>) {
  const rows = report ? comparisonRows(report) : [];
  const columns: readonly FinancialColumn<ComparisonRow>[] = [
    {
      id: "comparison",
      header: "So sánh",
      cell: (row) => (
        <div className="min-w-44">
          <p className="font-medium">{row.label}</p>
          <p className="text-xs text-muted-foreground">{row.line.basis}</p>
        </div>
      ),
    },
    {
      id: "actual",
      header: "Actual / forecast",
      align: "right",
      cell: (row) =>
        row.line.numeratorMinor === null ? "N/A" : <MoneyCell minor={row.line.numeratorMinor} />,
    },
    {
      id: "comparisonValue",
      header: "Comparator",
      align: "right",
      cell: (row) =>
        row.line.denominatorMinor === null ? (
          <span title={unavailableReason(row.line)}>N/A</span>
        ) : (
          <MoneyCell minor={row.line.denominatorMinor} />
        ),
    },
    {
      id: "variance",
      header: "Variance",
      align: "right",
      cell: (row) => (
        <div>
          {row.line.varianceMinor === null ? "N/A" : <MoneyCell minor={row.line.varianceMinor} />}
          <p className="text-xs text-muted-foreground">{formatBps(row.line.varianceBps)}</p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      cell: (row) => (
        <div className="flex min-w-44 flex-col gap-1">
          <ResultStatus status={row.line.status} />
          {row.line.status !== "available" ? (
            <p className="text-xs text-muted-foreground">{unavailableReason(row.line)}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "sources",
      header: "Nguồn",
      cell: (row) =>
        onSources ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSources({ label: row.label, line: row.line })}
          >
            Xem nguồn
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            {row.line.numeratorSourceIds.length + row.line.denominatorSourceIds.length} nguồn
          </span>
        ),
    },
  ];
  return (
    <FinancialDataTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.key}
      loading={loading}
      emptyTitle="Chưa có dữ liệu so sánh"
    />
  );
}
