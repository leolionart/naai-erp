"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { basisLabels, currentPeriodId } from "./performance-comparison-helpers";
import { ComparisonTable, Kpis } from "./performance-comparison-table";
import { FilterSheet } from "./performance-filter-sheet";
import { usePerformanceReport } from "./use-performance-report";

export function PerformanceComparisonQueueWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { report, loading, error, query } = usePerformanceReport();

  function applyFilters(data: FormData) {
    const next = new URLSearchParams();
    for (const [key, value] of data.entries())
      if (String(value).trim()) next.set(key, String(value));
    router.replace(`${pathname}?${next}`);
    setFiltersOpen(false);
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">
            {report?.period.label ?? query.get("periodId")} ·{" "}
            {report ? basisLabels[report.actualBasis] : query.get("actualBasis")}
          </p>
          <p className="text-xs text-muted-foreground">
            Cutoff {report?.asOfLocalDate ?? query.get("asOfInstant") ?? "cuối kỳ"} ·
            Asia/Ho_Chi_Minh
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setFiltersOpen(true)}>
            Bộ lọc
          </Button>
          <Button asChild>
            <Link
              href={`/reports/performance/${encodeURIComponent(query.get("periodId") ?? currentPeriodId())}?${query}`}
            >
              Xem chi tiết kỳ
            </Link>
          </Button>
        </div>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể tải performance report</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Kpis report={report} loading={loading} />
      <Card>
        <CardHeader>
          <CardTitle>So sánh hiệu suất</CardTitle>
          <CardDescription>MoM, YoY và forecast variance dùng cùng read model.</CardDescription>
        </CardHeader>
        <CardContent>
          <ComparisonTable report={report} loading={loading} />
        </CardContent>
      </Card>
      <FilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        query={query}
        onApply={applyFilters}
      />
    </div>
  );
}
