"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { basisLabels, type SourceSelection } from "./performance-comparison-helpers";
import { ComparisonTable, Kpis } from "./performance-comparison-table";
import { FilterSheet } from "./performance-filter-sheet";
import { SourceDialog } from "./performance-source-dialog";
import { usePerformanceReport } from "./use-performance-report";

export function PerformanceComparisonDetailWorkspace({ periodId }: Readonly<{ periodId: string }>) {
  const router = useRouter();
  const pathname = usePathname();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selection, setSelection] = useState<SourceSelection>();
  const { report, loading, error, query } = usePerformanceReport(periodId);

  function applyFilters(data: FormData) {
    const next = new URLSearchParams();
    for (const [key, value] of data.entries()) {
      if (key !== "periodId" && String(value).trim()) next.set(key, String(value));
    }
    router.replace(`${pathname}?${next}`);
    setFiltersOpen(false);
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="outline">
          <Link href={`/reports/performance?${query}`}>Quay lại tổng quan</Link>
        </Button>
        <Button variant="outline" onClick={() => setFiltersOpen(true)}>
          Bộ lọc kỳ
        </Button>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể tải chi tiết kỳ</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {report ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>{report.period.label}</CardTitle>
                <CardDescription>
                  {report.period.startsOn} → {report.period.endsOn} · cutoff {report.asOfLocalDate}
                </CardDescription>
              </div>
              <Badge variant="outline">{basisLabels[report.actualBasis]}</Badge>
            </div>
          </CardHeader>
        </Card>
      ) : null}
      <Kpis report={report} loading={loading} />
      <Card>
        <CardHeader>
          <CardTitle>Chi tiết công thức và nguồn</CardTitle>
          <CardDescription>
            Mở dialog để xem source IDs. Kết quả thiếu dữ liệu hoặc mẫu số 0 hiển thị N/A cùng
            nguyên nhân.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ComparisonTable report={report} loading={loading} onSources={setSelection} />
        </CardContent>
      </Card>
      {report?.confidenceFlags.length ? (
        <Alert>
          <AlertTitle>Confidence flags</AlertTitle>
          <AlertDescription className="mt-2 flex flex-wrap gap-2">
            {report.confidenceFlags.map((flag) => (
              <Badge key={`${flag.code}:${flag.reason}`} variant="outline">
                {flag.reason}
              </Badge>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
      <FilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        query={query}
        onApply={applyFilters}
      />
      <SourceDialog selection={selection} onOpenChange={() => setSelection(undefined)} />
    </div>
  );
}
