"use client";

import Link from "next/link";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { StatusBadge } from "@/components/financial/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ForecastVersion } from "@/lib/api";
import { useForecastCompositionQueueData } from "./use-forecast-composition-data";

const queueColumns: readonly FinancialColumn<ForecastVersion>[] = [
  {
    id: "forecast",
    header: "Phiên bản dự báo",
    cell: (row) => (
      <div className="flex min-w-48 flex-col gap-0.5">
        <Link
          className="font-medium underline"
          href={`/forecast/scenarios/${encodeURIComponent(row.id)}/composition`}
        >
          {row.id}
        </Link>
        <span className="text-xs text-muted-foreground">
          {row.scenario} · {row.actualBasis}
        </span>
      </div>
    ),
  },
  {
    id: "period",
    header: "Kỳ",
    cell: (row) => (
      <span>
        {row.startsOn} → {row.endsOn}
      </span>
    ),
  },
  {
    id: "snapshot",
    header: "Ảnh chụp dữ liệu",
    cell: (row) => (
      <span>
        {row.snapshotKind} · {row.asOfDate}
      </span>
    ),
  },
  { id: "state", header: "Trạng thái", cell: (row) => <StatusBadge status={row.state} /> },
];

export function ForecastCompositionQueueWorkspace() {
  const { rows, loading, error } = useForecastCompositionQueueData();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dự báo doanh thu, chi phí và dòng tiền</CardTitle>
        <CardDescription>
          Chọn forecast version để quản lý cấu phần và kiểm tra công thức dự báo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FinancialDataTable
          rows={rows}
          columns={queueColumns}
          rowKey={(row) => row.id}
          loading={loading}
          error={error}
          emptyTitle="Chưa có forecast version"
        />
      </CardContent>
    </Card>
  );
}
