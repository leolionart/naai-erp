"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CircleAlertIcon } from "lucide-react";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { KpiCard } from "@/components/financial/kpi-card";
import { MoneyCell } from "@/components/financial/money-cell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverActiveAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import {
  projectProfitabilityApi,
  type ProjectProfitabilityReport,
  type ProjectProfitabilitySummary,
  useAuthenticatedApiClient,
} from "@/lib/api";
import { ConfidenceBadges } from "./project-profitability-shared";
import {
  flagLabels,
  monthStart,
  percentage,
  queryFrom,
  ratioBps,
  today,
} from "./project-profitability-format";

export function ProjectProfitabilityQueueWorkspace() {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [report, setReport] = useState<ProjectProfitabilityReport>();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const query = useMemo(() => {
    const next = queryFrom(new URLSearchParams(searchParams.toString()));
    if (!next.has("asOf")) next.set("asOf", today());
    if (!next.has("periodStart")) next.set("periodStart", monthStart());
    if (!next.has("periodEnd")) next.set("periodEnd", today());
    return next;
  }, [searchParams]);
  const load = useCallback(async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(undefined);
    if (!hasToken) {
      setReport(undefined);
      setError("AUTH_REQUIRED");
      setLoading(false);
      return;
    }
    try {
      setReport(
        await client.data<ProjectProfitabilityReport>(`${projectProfitabilityApi.report}?${query}`),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải profitability report");
    } finally {
      setLoading(false);
    }
  }, [client, hasToken, hydrated, query]);
  useEffect(() => void load(), [load]);

  const columns: readonly FinancialColumn<ProjectProfitabilitySummary>[] = [
    {
      id: "project",
      header: "Dự án",
      cell: (row) => (
        <div className="flex min-w-52 flex-col gap-0.5">
          <Link
            className="font-medium underline"
            href={`/reports/project-profitability/projects/${encodeURIComponent(row.projectId)}?${query}`}
          >
            {row.projectCode} · {row.projectName}
          </Link>
          <span className="text-xs text-muted-foreground">
            {[row.clientName, row.serviceLineName, row.accountOwnerName]
              .filter(Boolean)
              .join(" · ") || "Chưa gán phân loại"}
          </span>
        </div>
      ),
    },
    {
      id: "revenue",
      header: "Doanh thu ghi nhận",
      align: "right",
      cell: (row) => <MoneyCell minor={row.recognizedRevenueMinor} />,
    },
    {
      id: "gross",
      header: "Gross margin",
      align: "right",
      cell: (row) => (
        <div>
          <MoneyCell minor={row.grossMarginMinor} />
          <span className="text-xs text-muted-foreground">{percentage(row.grossMarginBps)}</span>
        </div>
      ),
    },
    {
      id: "confidence",
      header: "Độ tin cậy",
      cell: (row) => <ConfidenceBadges flags={row.confidenceCodes} />,
    },
  ];

  function applyFilters(formData: FormData) {
    const next = new URLSearchParams();
    for (const key of [
      "asOf",
      "periodStart",
      "periodEnd",
      "clientId",
      "serviceLineId",
      "accountOwnerId",
      "confidenceFlag",
    ]) {
      const value = String(formData.get(key) ?? "").trim();
      if (value && value !== "all") next.set(key, value);
    }
    router.replace(`${pathname}?${next}`);
    setFiltersOpen(false);
  }

  const totals = report?.totals;
  const totalGrossBps = totals
    ? ratioBps(totals.grossMarginMinor, totals.recognizedRevenueMinor)
    : null;
  const flaggedCount = report?.items.filter((item) => item.confidenceCodes.length).length ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {report
            ? `${report.periodStart} → ${report.periodEnd} · as of ${report.asOf}`
            : "Đang tải kỳ báo cáo"}
        </p>
        <Button variant="outline" onClick={() => setFiltersOpen(true)}>
          Bộ lọc báo cáo
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <KpiCard
          title="Doanh thu ghi nhận"
          period="Không dùng tiền đã thu thay doanh thu"
          value={totals ? <MoneyCell minor={totals.recognizedRevenueMinor} /> : "—"}
          loading={loading}
        />
        <KpiCard
          title="Gross margin"
          period="Sau direct project cost"
          value={totals ? <MoneyCell minor={totals.grossMarginMinor} /> : "—"}
          comparison={totals ? percentage(totalGrossBps) : undefined}
          loading={loading}
        />
      </div>

      {flaggedCount ? (
        <Alert>
          <CircleAlertIcon />
          <AlertTitle>{flaggedCount} dự án cần kiểm tra độ tin cậy</AlertTitle>
          <AlertDescription>
            Mở drill-down để xem unbilled work, overdue AR, overrun hoặc dimensions còn thiếu.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Profitability theo dự án</CardTitle>
          <CardDescription>
            So sánh doanh thu và chi phí thực tế được ghi nhận trực tiếp cho từng dự án.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FinancialDataTable
            rows={report?.items ?? []}
            columns={columns}
            rowKey={(row) => row.projectId}
            loading={loading}
            error={error}
            emptyTitle="Chưa có dự án trong kỳ"
            emptyDescription="Đổi kỳ báo cáo hoặc kiểm tra dữ liệu revenue/cost đã post."
          />
        </CardContent>
      </Card>

      <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
        <PopoverActiveAnchor open={Boolean(filtersOpen)} />
        <PopoverContent
          align="end"
          sideOffset={8}
          className="max-h-[min(80vh,40rem)] w-[min(92vw,30rem)] overflow-y-auto"
        >
          <form action={applyFilters} className="flex flex-col">
            <PopoverHeader>
              <PopoverTitle>Bộ lọc profitability</PopoverTitle>
              <PopoverDescription>
                Kỳ và dimensions được lưu trên URL để chia sẻ đúng ngữ cảnh.
              </PopoverDescription>
            </PopoverHeader>
            <FieldGroup className="py-4 pr-1">
              <Field>
                <FieldLabel htmlFor="prf-start">Từ ngày</FieldLabel>
                <Input
                  id="prf-start"
                  name="periodStart"
                  type="date"
                  defaultValue={query.get("periodStart") ?? ""}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="prf-end">Đến ngày</FieldLabel>
                <Input
                  id="prf-end"
                  name="periodEnd"
                  type="date"
                  defaultValue={query.get("periodEnd") ?? ""}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="prf-as-of">As of</FieldLabel>
                <Input
                  id="prf-as-of"
                  name="asOf"
                  type="date"
                  defaultValue={query.get("asOf") ?? ""}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="prf-client">Khách hàng</FieldLabel>
                <Input id="prf-client" name="clientId" defaultValue={query.get("clientId") ?? ""} />
              </Field>
              <Field>
                <FieldLabel htmlFor="prf-service">Dòng dịch vụ</FieldLabel>
                <Input
                  id="prf-service"
                  name="serviceLineId"
                  defaultValue={query.get("serviceLineId") ?? ""}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="prf-owner">Người phụ trách</FieldLabel>
                <Input
                  id="prf-owner"
                  name="accountOwnerId"
                  defaultValue={query.get("accountOwnerId") ?? ""}
                />
              </Field>
              <Field>
                <FieldLabel>Confidence flag</FieldLabel>
                <Select name="confidenceFlag" defaultValue={query.get("confidenceFlag") ?? "all"}>
                  <SelectTrigger aria-label="Confidence flag">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all">Tất cả</SelectItem>
                      {Object.entries(flagLabels).map(([value, label]) => (
                        <SelectItem value={value} key={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
            <PopoverFooter className="sticky bottom-0 bg-popover py-2">
              <Button type="button" variant="outline" onClick={() => router.replace(pathname)}>
                Xóa bộ lọc
              </Button>
              <Button type="submit">Áp dụng</Button>
            </PopoverFooter>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}
