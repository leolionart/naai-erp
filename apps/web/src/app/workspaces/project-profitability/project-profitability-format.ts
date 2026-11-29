import type { ProfitabilityConfidenceFlag } from "@/lib/api";

export const today = () => new Date().toISOString().slice(0, 10);
export const monthStart = () => `${today().slice(0, 7)}-01`;
export const percentage = (bps: number | null) =>
  bps === null
    ? "Không có cơ sở"
    : `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(bps / 100)}%`;
export const ratioBps = (numerator: string, denominator: string): number | null => {
  const basis = BigInt(denominator);
  if (basis === 0n) return null;
  const value = BigInt(numerator) * 10_000n;
  const negative = value < 0n !== basis < 0n;
  const absoluteValue = value < 0n ? -value : value;
  const absoluteBasis = basis < 0n ? -basis : basis;
  const rounded = (absoluteValue + absoluteBasis / 2n) / absoluteBasis;
  return Number(negative ? -rounded : rounded);
};
export const flagLabels: Readonly<Record<ProfitabilityConfidenceFlag, string>> = {
  unbilled_work: "Doanh thu chưa xuất hóa đơn",
  overdue_ar: "Công nợ quá hạn",
  budget_overrun: "Vượt ngân sách",
  missing_dimensions: "Thiếu dimensions",
};

export function queryFrom(searchParams: URLSearchParams) {
  const query = new URLSearchParams();
  const startsOn = searchParams.get("startsOn") ?? searchParams.get("periodStart");
  const endsOn = searchParams.get("endsOn") ?? searchParams.get("periodEnd");
  const asOf =
    searchParams.get("asOfDate") ??
    searchParams.get("asOf") ??
    endsOn ??
    new Date().toISOString().slice(0, 10);
  const periodStart = startsOn ?? `${asOf.slice(0, 4)}-01-01`;
  const periodEnd = endsOn ?? asOf;

  query.set("asOf", asOf);
  query.set("periodStart", periodStart);
  query.set("periodEnd", periodEnd);

  for (const key of ["clientId", "serviceLineId", "accountOwnerId", "confidenceFlag"]) {
    const value = searchParams.get(key);
    if (value) query.set(key, value);
  }
  return query;
}
