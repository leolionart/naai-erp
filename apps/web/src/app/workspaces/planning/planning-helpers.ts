import { planningApi, type ForecastVersion, type RevenueTarget } from "@/lib/api";

export type PlanningKind = "targets" | "forecasts";
export type PlanningRow = RevenueTarget | ForecastVersion;
export type PlanningAction = "publish" | "supersede";

export const todayIsoDate = () => new Date().toISOString().slice(0, 10);

export function queryPath(kind: PlanningKind, params: URLSearchParams) {
  const base = kind === "targets" ? planningApi.targets : planningApi.forecasts;
  return params.size ? `${base}?${params}` : base;
}

export function buildPlanningQuery(kind: PlanningKind, searchParams: URLSearchParams) {
  const query = new URLSearchParams();
  const keys =
    kind === "targets"
      ? ["periodKind", "actualBasis", "state", "startsOn", "endsOn"]
      : ["scenario", "snapshotKind", "actualBasis", "state", "startsOn", "endsOn"];
  for (const key of keys) {
    const value = searchParams.get(key);
    if (value) query.set(key, value);
  }
  return query;
}

export function buildPlanningCreateBody(kind: PlanningKind, form: FormData) {
  const common = {
    schemaVersion: 1,
    versionNumber: Number(form.get("versionNumber")),
    previousVersionId: String(form.get("previousVersionId") || "") || undefined,
    startsOn: form.get("startsOn"),
    endsOn: form.get("endsOn"),
    actualBasis: form.get("actualBasis"),
    currency: form.get("currency"),
    dimensions: {
      teamId: String(form.get("teamId") || "") || undefined,
      serviceLineCode: String(form.get("serviceLineCode") || "") || undefined,
      ownerId: String(form.get("ownerId") || "") || undefined,
    },
    reason: form.get("reason"),
  };
  return kind === "targets"
    ? { ...common, periodKind: form.get("periodKind"), amountMinor: form.get("amountMinor") }
    : {
        ...common,
        scenario: form.get("scenario"),
        customScenarioName: String(form.get("customScenarioName") || "") || undefined,
        snapshotKind: form.get("snapshotKind"),
        asOfDate: form.get("asOfDate"),
      };
}

export function buildPlanningFilterParams(form: FormData) {
  const query = new URLSearchParams();
  for (const [key, value] of form.entries()) {
    if (String(value) && value !== "__all") query.set(key, String(value));
  }
  return query;
}
