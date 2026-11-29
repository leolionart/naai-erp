"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { ExecutiveMetricsContract } from "@naai-erp/contracts";
import { AlertTriangle, Filter, Info, Search } from "lucide-react";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { KpiCard } from "@/components/financial/kpi-card";
import { ModulePage } from "@/components/layout/module-page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QuickDatePresetButtons } from "@/components/ui/quick-date-range-picker";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverActiveAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { pages, type ExecutiveMetricKind, type Metric } from "./executive-metric-pages";
import { reportMetrics } from "./executive-metric-formatting";
import { useExecutiveMetricClient } from "./use-executive-metric-client";

export function ExecutiveMetricWorkspace({ kind }: Readonly<{ kind: ExecutiveMetricKind }>) {
  const config = pages.find((page) => page.kind === kind)!;
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const client = useExecutiveMetricClient();
  const [filterOpen, setFilterOpen] = useState(false);
  const [source, setSource] = useState<Metric | null>(null);
  const [report, setReport] = useState<ExecutiveMetricsContract | null>(null);
  const [businessMode, setBusinessMode] = useState<"controlled" | "solopreneur">("controlled");
  const [loadError, setLoadError] = useState<string | null>(null);
  const currentDate = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const currentYearStart = `${currentDate.slice(0, 4)}-01-01`;
  const [startsOn, setStartsOn] = useState(searchParams.get("startsOn") ?? currentYearStart);
  const [endsOn, setEndsOn] = useState(searchParams.get("endsOn") ?? currentDate);
  const [serviceLine, setServiceLine] = useState(searchParams.get("serviceLineCode") ?? "");
  const queryKey = searchParams.toString();
  useEffect(() => {
    const query = new URLSearchParams(queryKey);
    const periodEnd = query.get("endsOn") ?? currentDate;
    if (!query.has("startsOn")) query.set("startsOn", currentYearStart);
    if (!query.has("endsOn")) query.set("endsOn", periodEnd);
    if (!query.has("asOfInstant")) query.set("asOfInstant", `${periodEnd}T16:59:59.999Z`);
    if (!query.has("framework")) query.set("framework", "TT133");
    const controller = new AbortController();
    client
      .data<ExecutiveMetricsContract>(`reports/executive-metrics?${query.toString()}`, {
        signal: controller.signal,
      })
      .then((data) => {
        setReport(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setReport(null);
          setLoadError(error instanceof Error ? error.message : "Không tải được chỉ số điều hành");
        }
      });
    return () => controller.abort();
  }, [client, currentDate, currentYearStart, queryKey]);
  useEffect(() => {
    let cancelled = false;
    client
      .data<{ operatingMode?: "controlled" | "solopreneur" }>("organization-workflow-policy")
      .then((policy) => {
        if (!cancelled && policy.operatingMode) setBusinessMode(policy.operatingMode);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [client]);
  const rows = report ? reportMetrics(report, kind) : [];
  const columns = useMemo<readonly FinancialColumn<Metric>[]>(
    () => [
      {
        id: "metric",
        header: "Chỉ số",
        cell: (row) => (
          <div className="flex flex-col gap-1">
            <strong>{row.label}</strong>
            <span className="text-xs text-muted-foreground">{row.code}</span>
          </div>
        ),
      },
      {
        id: "value",
        header: "Giá trị exact",
        align: "right",
        cell: (row) => <strong>{row.value}</strong>,
      },
      { id: "formula", header: "Công thức", cell: (row) => row.formula },
      {
        id: "status",
        header: "Trạng thái",
        cell: (row) => (
          <Badge
            variant={
              row.status === "ready" || businessMode === "solopreneur" ? "secondary" : "outline"
            }
          >
            {row.status === "ready" || businessMode === "solopreneur" ? "Sẵn sàng" : "Cần review"}
          </Badge>
        ),
      },
      {
        id: "source",
        header: "Nguồn",
        cell: (row) => (
          <Button variant="outline" size="sm" onClick={() => setSource(row)}>
            <Search />
            Xem nguồn
          </Button>
        ),
      },
    ],
    [businessMode],
  );
  function applyFilters() {
    const query = new URLSearchParams(searchParams.toString());
    query.set("startsOn", startsOn);
    query.set("endsOn", endsOn);
    if (serviceLine) query.set("serviceLineCode", serviceLine);
    else query.delete("serviceLineCode");
    router.push(`${pathname}?${query.toString()}`);
    setFilterOpen(false);
  }
  return (
    <ModulePage
      title={config.title}
      section="Chỉ số điều hành"
      sectionHref="/reports/executive-metrics"
      description={config.description}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">
              {startsOn}–{endsOn}
            </Badge>
            <Badge variant="secondary">
              {businessMode === "solopreneur"
                ? "Số liệu cập nhật ngay"
                : report?.formulaVersion
                  ? "Số liệu dồn tích chuẩn"
                  : "Chưa có báo cáo"}
            </Badge>
            <Badge variant="outline">
              {report ? "Dữ liệu hệ thống" : "Không dùng dữ liệu mẫu"}
            </Badge>
            {serviceLine ? <Badge variant="outline">Service line: {serviceLine}</Badge> : null}
          </div>
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <Filter />
            Bộ lọc
          </Button>
        </div>
        {loadError ? (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Chưa tải được dữ liệu hệ thống</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-3">
              <span>
                {loadError}. Không có số liệu mẫu nào được dùng thay cho dữ liệu hệ thống.
              </span>
              <Button asChild size="sm" variant="outline">
                <Link href="/settings/executive-metrics">Kiểm tra policy và mapping</Link>
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        {businessMode !== "solopreneur" && rows.some((row) => row.status === "review") ? (
          <Alert>
            <AlertTriangle />
            <AlertTitle>Có chỉ số cần review</AlertTitle>
            <AlertDescription>
              Kiểm tra policy, mapping và nguồn trước khi dùng cho quyết định vốn hoặc đầu tư.
            </AlertDescription>
          </Alert>
        ) : null}
        {report && kind === "roi" && rows.length === 0 ? (
          <Alert>
            <Info />
            <AlertTitle>Chưa cấu hình ROI</AlertTitle>
            <AlertDescription>
              Tạo định nghĩa ROI và duyệt các dữ kiện lợi ích/chi phí có nguồn xác thực trước khi hệ
              thống tính chỉ số.
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.slice(0, 3).map((row) => (
            <KpiCard
              key={row.code}
              title={row.label}
              period={`${startsOn}–${endsOn}`}
              value={row.value}
              comparison={row.formula}
              footer={
                <Badge
                  variant={
                    row.status === "ready" || businessMode === "solopreneur"
                      ? "secondary"
                      : "outline"
                  }
                >
                  {row.status === "ready" || businessMode === "solopreneur"
                    ? "Sẵn sàng"
                    : "Cần review"}
                </Badge>
              }
            />
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Bảng chỉ số exact</CardTitle>
            <CardDescription>
              Bảng số liệu là bằng chứng chính; không suy luận giá trị từ biểu đồ.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FinancialDataTable rows={rows} columns={columns} rowKey={(row) => row.code} />
          </CardContent>
        </Card>
      </div>
      <Popover open={filterOpen} onOpenChange={setFilterOpen}>
        <PopoverActiveAnchor open={Boolean(filterOpen)} />
        <PopoverContent
          align="end"
          sideOffset={8}
          className="max-h-[min(80vh,40rem)] w-[min(92vw,30rem)] overflow-y-auto"
        >
          <PopoverHeader>
            <PopoverTitle>Bộ lọc chỉ số điều hành</PopoverTitle>
            <PopoverDescription>
              Filter được lưu vào URL để chia sẻ và tải lại cùng phạm vi.
            </PopoverDescription>
          </PopoverHeader>
          <div className="px-4">
            <FieldGroup>
              <QuickDatePresetButtons
                onSelectRange={(start, end) => {
                  setStartsOn(start);
                  setEndsOn(end);
                }}
              />
              <Field>
                <FieldLabel htmlFor="executive-start">Từ ngày</FieldLabel>
                <Input
                  id="executive-start"
                  type="date"
                  value={startsOn}
                  onChange={(event) => setStartsOn(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="executive-end">Đến ngày</FieldLabel>
                <Input
                  id="executive-end"
                  type="date"
                  value={endsOn}
                  onChange={(event) => setEndsOn(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="executive-service-line">Service line</FieldLabel>
                <Input
                  id="executive-service-line"
                  value={serviceLine}
                  onChange={(event) => setServiceLine(event.target.value)}
                  placeholder="web-app"
                />
              </Field>
            </FieldGroup>
          </div>
          <PopoverFooter>
            <Button onClick={applyFilters}>Áp dụng</Button>
          </PopoverFooter>
        </PopoverContent>
      </Popover>
      <Dialog
        open={Boolean(source)}
        onOpenChange={(open) => {
          if (!open) setSource(null);
        }}
      >
        <DialogContent className="max-h-[min(90vh,48rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nguồn chỉ số {source?.label}</DialogTitle>
            <DialogDescription>
              Trace công thức và source set dùng để tính giá trị exact.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 text-sm">
            <div>
              <strong>Source</strong>
              <p className="text-muted-foreground">{source?.source}</p>
            </div>
            <div>
              <strong>Formula</strong>
              <p className="text-muted-foreground">{source?.formula}</p>
            </div>
            <div>
              <strong>Cutoff</strong>
              <p className="text-muted-foreground">
                {report?.period.asOfDate ?? "Chưa có cutoff từ API"}
                {report?.sourceBoundary.ledgerCutoffFingerprint
                  ? ` · ${report.sourceBoundary.ledgerCutoffFingerprint}`
                  : ""}
              </p>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Đóng</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ModulePage>
  );
}
