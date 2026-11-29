import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import type { ProfitabilityBreakdownRow, ProfitabilityConfidenceFlag } from "@/lib/api";
import { formatExactInteger } from "@/lib/format";
import { flagLabels } from "./project-profitability-format";

export function ConfidenceBadges({
  flags,
}: Readonly<{ flags: readonly ProfitabilityConfidenceFlag[] }>) {
  if (!flags.length) return <StatusBadge status="verified" />;
  return (
    <div className="flex max-w-64 flex-wrap gap-1">
      {flags.map((flag) => (
        <Badge variant="outline" key={flag}>
          {flagLabels[flag]}
        </Badge>
      ))}
    </div>
  );
}

export function BreakdownTable({
  title,
  description,
  rows,
}: Readonly<{ title: string; description: string; rows: readonly ProfitabilityBreakdownRow[] }>) {
  const columns: readonly FinancialColumn<ProfitabilityBreakdownRow>[] = [
    {
      id: "line",
      header: "Khoản mục",
      cell: (row) => (
        <div className="flex min-w-48 flex-col">
          <span className="font-medium">{row.label}</span>
          <span className="text-xs text-muted-foreground">
            {[row.kind, row.costClass, row.sourceType].filter(Boolean).join(" · ")}
          </span>
        </div>
      ),
    },
    {
      id: "hours",
      header: "Giờ",
      align: "right",
      cell: (row) => (row.hours ? formatExactInteger(row.hours) : "—"),
    },
    {
      id: "amount",
      header: "Giá trị",
      align: "right",
      cell: (row) => <MoneyCell minor={row.amountMinor} />,
    },
    {
      id: "source",
      header: "Nguồn / version",
      cell: (row) => {
        const source = row.journalId ?? row.runId ?? row.costRateVersionId ?? row.sourceId;
        return source ? <span className="font-mono text-xs">{source}</span> : "—";
      },
    },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <FinancialDataTable rows={rows} columns={columns} rowKey={(row) => row.id} />
      </CardContent>
    </Card>
  );
}
