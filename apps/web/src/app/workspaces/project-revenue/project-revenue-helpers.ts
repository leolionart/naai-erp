import { projectRevenueApi, type RevenueAxes } from "@/lib/api";

export const DANGEROUS_REVENUE_ACTIONS = ["reject", "reverse", "supersede"] as const;

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isDangerousRevenueAction(action: string | undefined): boolean {
  return Boolean(action && (DANGEROUS_REVENUE_ACTIONS as readonly string[]).includes(action));
}

export function mapRevenueAxesWire(
  wire: Record<string, string | boolean>,
  fallbackAsOf: string,
): RevenueAxes {
  const recognized = BigInt(String(wire.recognizedRevenueMinor ?? "0"));
  const invoiced = BigInt(String(wire.invoicedRevenueMinor ?? "0"));
  const collected = String(wire.collectedCashMinor ?? "0").split(".")[0] || "0";
  return {
    startsOn: "—",
    endsOn: String(wire.asOf ?? fallbackAsOf),
    recognizedNetMinor: recognized.toString(),
    invoicedNetMinor: invoiced.toString(),
    collectedGrossMinor: collected,
    collectedNetMinor: collected,
    deferredRevenueMinor: (invoiced > recognized ? invoiced - recognized : 0n).toString(),
    contractAssetMinor: (recognized > invoiced ? recognized - invoiced : 0n).toString(),
  } as RevenueAxes;
}

export function buildBudgetCreateBody(
  projectId: string,
  existingCount: number,
  formData: FormData,
) {
  return {
    schemaVersion: 1,
    projectId,
    versionNumber: existingCount + 1,
    kind: existingCount ? "revision" : "baseline",
    currency: formData.get("currency"),
    effectiveOn: formData.get("effectiveFrom"),
    lines: [
      { id: `revenue-${Date.now()}`, category: "revenue", amountMinor: formData.get("revenue") },
      { id: `direct-${Date.now()}`, category: "vendor", amountMinor: formData.get("directCost") },
    ],
    reason: formData.get("reason"),
  };
}

export function resolveRevenueResourcePath(
  kind: "budget" | "scope" | "recognition",
  id: string,
): string {
  if (kind === "scope") return projectRevenueApi.scopeChange(id);
  if (kind === "recognition") return projectRevenueApi.event(id);
  return id;
}
