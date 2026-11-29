import type { ForecastComponent } from "@/lib/api";

export const SECTION_LABELS = {
  revenue: "Doanh thu",
  expense: "Chi phí",
  cash: "Dòng tiền",
} as const;

export type ForecastComponentTransitionDraft = Readonly<{
  component: ForecastComponent;
  action: "review" | "exclude";
}>;

export function filterForecastComponents(
  components: readonly ForecastComponent[],
  filters: {
    section: string | null;
    kind: string | null;
    reviewState: string | null;
  },
): ForecastComponent[] {
  return components.filter(
    (row) =>
      (!filters.section || row.section === filters.section) &&
      (!filters.kind || row.kind === filters.kind) &&
      (!filters.reviewState || row.reviewState === filters.reviewState),
  );
}

export function buildForecastFilterQuery(form: FormData): URLSearchParams {
  const query = new URLSearchParams();
  for (const [key, value] of form.entries()) {
    if (value && value !== "__all") query.set(key, String(value));
  }
  return query;
}
