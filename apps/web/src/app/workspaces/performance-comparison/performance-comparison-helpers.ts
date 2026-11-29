import type { PerformanceComparisonLineContract } from "@naai-erp/contracts";
import type { PerformanceComparison } from "@/lib/api";

export type ComparisonRow = Readonly<{
  key: "monthOverMonth" | "yearOverYear" | "actualVsRetainedForecast" | "forecastVsFullTarget";
  label: string;
  line: PerformanceComparisonLineContract;
}>;

export type SourceSelection = Readonly<{
  label: string;
  line: PerformanceComparisonLineContract;
}>;

export const currentPeriodId = () => `CAL-${new Date().toISOString().slice(0, 7)}`;

export const basisLabels = {
  recognized: "Doanh thu ghi nhận",
  invoiced: "Doanh thu đã xuất hóa đơn",
  collected: "Tiền đã thu",
} as const;

export const reasonLabels: Readonly<Record<string, string>> = {
  "numerator_missing:actual_missing": "Chưa có actual cho kỳ và actual basis đã chọn",
  "denominator_missing:published_target_missing":
    "Chưa có target đã publish cho kỳ và actual basis đã chọn",
  "denominator_missing:published_forecast_snapshot_missing":
    "Chưa có forecast snapshot đã publish cho kỳ này",
  "denominator_missing:previous_period_missing": "Chưa có dữ liệu kỳ trước tương ứng",
  "denominator_missing:prior_year_missing": "Chưa có dữ liệu cùng kỳ năm trước",
  comparison_denominator_zero: "Mẫu số bằng 0 nên phần trăm không có ý nghĩa",
};

export function formatBps(value: number | null) {
  return value === null
    ? "N/A"
    : `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value / 100)}%`;
}

export function unavailableReason(line: PerformanceComparisonLineContract) {
  return line.reason ? (reasonLabels[line.reason] ?? line.reason) : "Không đủ cơ sở so sánh";
}

export function queryFrom(searchParams: URLSearchParams, periodId?: string) {
  const query = new URLSearchParams();
  const activePeriod = periodId ?? searchParams.get("periodId") ?? currentPeriodId();
  const todayStr = new Date().toISOString().substring(0, 10);
  query.set("periodId", activePeriod);
  query.set(
    "periodBasis",
    searchParams.get("periodBasis") ?? (activePeriod.startsWith("FY") ? "fiscal" : "calendar"),
  );
  query.set(
    "actualBasis",
    searchParams.get("actualBasis") ?? searchParams.get("basis") ?? "recognized",
  );
  query.set(
    "asOfInstant",
    searchParams.get("asOfInstant") ?? searchParams.get("asOf") ?? `${todayStr}T16:59:59.999Z`,
  );
  for (const key of ["forecastVersionId", "teamId", "serviceLineCode", "ownerId"]) {
    const value = searchParams.get(key);
    if (value) query.set(key, value);
  }
  return query;
}

export function comparisonRows(report: PerformanceComparison): readonly ComparisonRow[] {
  return [
    { key: "monthOverMonth", label: "Month over month", line: report.monthOverMonth },
    { key: "yearOverYear", label: "Year over year", line: report.yearOverYear },
    {
      key: "actualVsRetainedForecast",
      label: "Actual vs retained forecast",
      line: report.actualVsRetainedForecast,
    },
    {
      key: "forecastVsFullTarget",
      label: "Forecast vs full target",
      line: report.forecastVsFullTarget,
    },
  ];
}
